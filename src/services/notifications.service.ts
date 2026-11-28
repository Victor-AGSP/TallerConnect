import { ENV } from '@/config/env';
import type {
  CancellationRequestResponseDto,
  DailyIntakeCapacityResponseDto,
  MechanicCapacityResponseDto,
  StockAlertPageResponseDto,
} from '@/dto/notice.dto';
import { CanceledError } from 'axios';
import { NotificationQueryParamsDto } from '@/dto/notification.dto';
import {
  mapDailyIntakeExceededNotice,
  mapLowStockNotices,
  mapMechanicsOverLimitNotice,
  mapPendingCancellationNotices,
} from '@/mappers/notice.mapper';
import {
  deriveWorkshopNotificationsFromDomain,
  mapContractNotification,
} from '@/mappers/notification.mapper';
import { mockNotices } from '@/mocks/notices.mock';
import { mockNotifications } from '@/mocks/notifications.mock';
import type { Notice } from '@/models/notice.model';
import {
  NotificationContractStatus,
  WorkshopNotification,
} from '@/models/notification.model';
import { apiClient } from '@/services/api/client';
import { headerCount, LIST_MAX_ITEMS, LIST_MAX_PAGES, ListTooLargeError } from '@/services/api/pagination';
import { isCurrentSession, sessionGeneration } from '@/services/api/session-identity';
import { HTTP_STATUS, type ApiRequestConfig } from '@/services/api/types';
import { budgetsService } from '@/services/budgets.service';
import { ordersService } from '@/services/orders.service';
import { partsService } from '@/services/parts.service';
import {
  ServiceError,
  normalizeNotificationServiceError,
} from '@/services/service-error';

export { ServiceError, normalizeNotificationServiceError };

const USE_MOCKS = ENV.USE_MOCK_SERVICES;

/** `limite` máximo de GET /notificaciones (MS1: 1–100, por defecto 50). */
const NOTIFICATIONS_PAGE_LIMIT = 100;

/** Identificador de aviso: entero positivo seguro, sin conversiones con pérdida. */
export function parseNotificationId(id: string | number): string {
  const text = String(id);
  if (!/^[1-9]\d*$/.test(text) || !Number.isSafeInteger(Number(text))) {
    throw new ServiceError({
      message: 'El identificador del aviso no es válido.',
      status: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      code: 'NOTIFICATION_INVALID_ID',
      domain: 'notifications',
    });
  }
  return text;
}

/**
 * Filtra y pagina localmente una lista de notificaciones según NotificationQueryParamsDto.
 */
export function filterNotificationsByParams(
  notifications: WorkshopNotification[],
  params?: NotificationQueryParamsDto
): WorkshopNotification[] {
  if (!params) {
    return [...notifications];
  }

  let filtered = [...notifications];

  const categoryFilter = params.categoria ?? params.category;
  if (categoryFilter) {
    filtered = filtered.filter((n) => n.category === categoryFilter);
  }

  const unreadOnly = params.solo_no_leidas ?? params.unreadOnly;
  if (unreadOnly === true) {
    filtered = filtered.filter((n) => !n.read);
  }

  const roleFilter = params.rol ?? params.role;
  if (roleFilter && roleFilter !== 'all') {
    filtered = filtered.filter(
      (n) => n.targetRole === 'all' || n.targetRole === roleFilter
    );
  }

  const orderFilter =
    params.orden_id != null
      ? String(params.orden_id)
      : params.orderId
      ? String(params.orderId)
      : undefined;
  if (orderFilter) {
    filtered = filtered.filter((n) => n.orderId === orderFilter);
  }

  const start = params.skip && params.skip > 0 ? params.skip : 0;
  const end =
    params.limit && params.limit > 0 ? start + params.limit : undefined;

  return filtered.slice(start, end);
}

/**
 * Contrato común para los adaptadores (Mock y Real HTTP/Fallback) de Avisos/Notificaciones.
 */
export interface NotificationServiceAdapter {
  getNotifications(
    params?: NotificationQueryParamsDto
  ): Promise<WorkshopNotification[]>;
  getNotices(): Promise<Notice[]>;
  getUnreadCount(params?: NotificationQueryParamsDto): Promise<number>;
  /** MS1 responde 204 sin cuerpo: no hay notificación que devolver. */
  markAsRead(id: string | number): Promise<void>;
  /** MS1 responde 204 sin cuerpo: no publica cuántos avisos actualizó. */
  markAllAsRead(): Promise<void>;
  getContractStatus(): NotificationContractStatus;
  resetMocks?(): void;
}

/**
 * Adaptador simulado (Mock) en memoria para avisos y notificaciones.
 */
export class MockNotificationAdapter implements NotificationServiceAdapter {
  private notifications: WorkshopNotification[];
  private notices: Notice[];
  private readonly delayMs: number;

  constructor(
    initialNotifications: WorkshopNotification[] = mockNotifications,
    delayMs = 0,
    initialNotices: Notice[] = mockNotices
  ) {
    this.notifications = initialNotifications.map((n) => ({ ...n }));
    this.notices = initialNotices.map((n) => ({ ...n }));
    this.delayMs = delayMs;
  }

  private async simulateDelay(): Promise<void> {
    if (this.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    }
  }

  resetMocks(
    initialNotifications: WorkshopNotification[] = mockNotifications,
    initialNotices: Notice[] = mockNotices
  ): void {
    this.notifications = initialNotifications.map((n) => ({ ...n }));
    this.notices = initialNotices.map((n) => ({ ...n }));
  }

  getContractStatus(): NotificationContractStatus {
    return 'mock';
  }

  async getNotifications(
    params?: NotificationQueryParamsDto
  ): Promise<WorkshopNotification[]> {
    await this.simulateDelay();
    return filterNotificationsByParams(this.notifications, params);
  }

  async getNotices(): Promise<Notice[]> {
    await this.simulateDelay();
    return this.notices.map((n) => ({ ...n }));
  }

  async getUnreadCount(params?: NotificationQueryParamsDto): Promise<number> {
    await this.simulateDelay();
    const list = filterNotificationsByParams(this.notifications, {
      ...params,
      unreadOnly: true,
    });
    return list.length;
  }

  async markAsRead(id: string | number): Promise<void> {
    await this.simulateDelay();
    const targetId = String(id);
    const index = this.notifications.findIndex((n) => n.id === targetId);
    if (index === -1) {
      throw new ServiceError({
        message: 'El aviso o notificación solicitado no existe.',
        status: HTTP_STATUS.NOT_FOUND,
        code: 'NOTIFICATION_NOT_FOUND',
        domain: 'notifications',
      });
    }

    this.notifications[index] = { ...this.notifications[index], read: true };
  }

  async markAllAsRead(): Promise<void> {
    await this.simulateDelay();
    this.notifications = this.notifications.map((item) =>
      item.read ? item : { ...item, read: true }
    );
  }
}

export interface RealNotificationAdapterOptions {
  contractEnabled?: boolean;
}

/**
 * Adaptador HTTP real conectado a:
 * 1) Los endpoints reales de avisos publicados en los contratos de MS2 y MS3:
 *    - `GET /inventario/alertas` (MS3)
 *    - `GET /ordenes/cancelaciones/pendientes` (MS2)
 *    - `GET /ordenes/configuracion/capacidad/mecanicos` (MS2)
 *    - `GET /ordenes/configuracion/capacidad/ingresos-diarios` (MS2)
 * 2) El endpoint `/notificaciones` si se habilita explícitamente (`ENABLE_NOTIFICATIONS_API`),
 *    con derivación operativa de respaldo cuando no está disponible.
 */
export class RealNotificationAdapter implements NotificationServiceAdapter {
  private contractEnabled: boolean;
  private contractStatus: NotificationContractStatus;
  private readFallbackIds: Set<string>;

  constructor(options?: RealNotificationAdapterOptions) {
    this.contractEnabled =
      options?.contractEnabled ?? ENV.ENABLE_NOTIFICATIONS_API;
    this.contractStatus = this.contractEnabled
      ? 'available'
      : 'unavailable_fallback';
    this.readFallbackIds = new Set<string>();
  }

  setContractEnabled(enabled: boolean): void {
    this.contractEnabled = enabled;
    this.contractStatus = enabled ? 'available' : 'unavailable_fallback';
  }

  getContractStatus(): NotificationContractStatus {
    return this.contractStatus;
  }

  private isContractUnavailableStatus(status: number | null): boolean {
    return (
      status === HTTP_STATUS.NOT_FOUND ||
      status === 501
    );
  }

  /**
   * Consulta los 4 endpoints reales de avisos definidos en los contratos MS2 y MS3:
   * - `GET /inventario/alertas` (`PaginaAlertas` en MS3)
   * - `GET /ordenes/cancelaciones/pendientes` (`SolicitudCancelacionRespuesta[]` en MS2)
   * - `GET /ordenes/configuracion/capacidad/mecanicos` (`CapacidadMecanicoRespuesta` en MS2)
   * - `GET /ordenes/configuracion/capacidad/ingresos-diarios` (`CupoDiarioIngresosRespuesta` en MS2)
   */
  async getNotices(): Promise<Notice[]> {
    const [
      stockAlertsResult,
      cancellationsResult,
      mechanicCapResult,
      dailyIntakeResult,
    ] = await Promise.allSettled([
      apiClient.get<StockAlertPageResponseDto>('/inventario/alertas', {
        skipSessionLogoutOn403: true,
      }),
      apiClient.get<CancellationRequestResponseDto[]>(
        '/ordenes/cancelaciones/pendientes',
        { skipSessionLogoutOn403: true }
      ),
      apiClient.get<MechanicCapacityResponseDto>(
        '/ordenes/configuracion/capacidad/mecanicos',
        { skipSessionLogoutOn403: true }
      ),
      apiClient.get<DailyIntakeCapacityResponseDto>(
        '/ordenes/configuracion/capacidad/ingresos-diarios',
        { skipSessionLogoutOn403: true }
      ),
    ]);

    const notices: Notice[] = [];

    if (stockAlertsResult.status === 'fulfilled') {
      notices.push(...mapLowStockNotices(stockAlertsResult.value.data));
    }

    if (cancellationsResult.status === 'fulfilled') {
      notices.push(
        ...mapPendingCancellationNotices(cancellationsResult.value.data)
      );
    }

    if (mechanicCapResult.status === 'fulfilled') {
      const capNotice = mapMechanicsOverLimitNotice(
        mechanicCapResult.value.data
      );
      if (capNotice) {
        notices.push(capNotice);
      }
    }

    if (dailyIntakeResult.status === 'fulfilled') {
      const intakeNotice = mapDailyIntakeExceededNotice(
        dailyIntakeResult.value.data
      );
      if (intakeNotice) {
        notices.push(intakeNotice);
      }
    }

    return notices;
  }

  private async buildDerivedFallbackNotifications(
    params?: NotificationQueryParamsDto
  ): Promise<WorkshopNotification[]> {
    this.contractStatus = 'unavailable_fallback';
    const [orders, budgets, parts] = await Promise.all([
      ordersService.getOrders(),
      budgetsService.getBudgets(),
      partsService.getParts(),
    ]);

    const derived = deriveWorkshopNotificationsFromDomain({
      orders,
      budgets,
      parts,
    }).map((item) => ({
      ...item,
      read: item.read || this.readFallbackIds.has(item.id),
    }));

    return filterNotificationsByParams(derived, params);
  }

  private statusOf(error: unknown): number | null {
    return typeof error === 'object' &&
      error !== null &&
      'status' in error &&
      typeof (error as { status: unknown }).status === 'number'
      ? (error as { status: number }).status
      : null;
  }

  /** Ejecuta la consulta del contrato y cae en la derivación solo si el endpoint no está publicado. */
  private async withContract<T>(
    query: () => Promise<T>,
    fallback: () => Promise<T>
  ): Promise<T> {
    const generation = sessionGeneration();
    const checked = async (operation: () => Promise<T>) => {
      const result = await operation();
      if (!isCurrentSession(generation)) throw new CanceledError('La sesión cambió durante la consulta.');
      return result;
    };
    if (!this.contractEnabled) return checked(fallback);
    try {
      const result = await checked(query);
      this.contractStatus = 'available';
      return result;
    } catch (error: unknown) {
      if (!isCurrentSession(generation)) throw new CanceledError('La sesión cambió durante la consulta.');
      if (this.isContractUnavailableStatus(this.statusOf(error))) return checked(fallback);
      throw error;
    }
  }

  private requestPage(offset: number, limit: number, unreadOnly: boolean, signal?: AbortSignal, generation = sessionGeneration()) {
    return apiClient.get<unknown>(ENV.ROUTES.NOTIFICATIONS, {
      params: {
        limite: limit,
        offset,
        ...(unreadOnly ? { solo_no_leidas: true } : {}),
      },
      skipSessionLogoutOn403: true,
      signal,
      __sessionGeneration: generation,
    } as ApiRequestConfig);
  }

  /**
   * GET /notificaciones (MS1) recorriendo `offset` por filas recibidas hasta
   * `X-Notificaciones-Total`. El orden es `creado_en` descendente sin snapshot:
   * un aviso nuevo desplaza la lista, por lo que se deduplica por id y un total
   * que cambia entre páginas se informa en vez de mostrar una bandeja dudosa.
   */
  private async fetchContractNotifications(unreadOnly: boolean): Promise<WorkshopNotification[]> {
    const items: WorkshopNotification[] = [];
    const seen = new Set<string>();
    let offset = 0;
    let total: number | null | undefined;
    const generation = sessionGeneration();
    const started = Date.now();
    const controller = new AbortController();
    let exhausted = false;
    const timer = setTimeout(() => { exhausted = true; controller.abort(); }, 30_000);
    const check = () => {
      if (!isCurrentSession(generation)) throw new CanceledError('La sesión cambió durante la consulta.');
      if (exhausted || Date.now() - started >= 30_000) throw new ListTooLargeError();
    };
    try {
      for (let page = 0; page < LIST_MAX_PAGES; page++) {
        check();
        const response = await this.requestPage(offset, NOTIFICATIONS_PAGE_LIMIT, unreadOnly, controller.signal, generation);
        check();
        const rows: unknown = response.data;
        if (!Array.isArray(rows) || rows.length > NOTIFICATIONS_PAGE_LIMIT) {
          throw new Error('El servidor devolvió una lista de notificaciones inválida.');
        }
        const pageTotal = headerCount(response.headers, 'X-Notificaciones-Total');
        if (pageTotal !== null && offset + rows.length > pageTotal) throw new Error('Total de notificaciones incompatible.');
        if (offset + rows.length > LIST_MAX_ITEMS) throw new ListTooLargeError();
        if (total === undefined) total = pageTotal;
        else if (pageTotal !== total) {
          throw new Error('Las notificaciones cambiaron mientras se cargaban. Actualiza la bandeja.');
        }

        let fresh = 0;
        for (const item of rows.map(mapContractNotification)) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          items.push(item);
          fresh += 1;
        }

        offset += rows.length;
        const hasMore = total !== null ? offset < total : rows.length === NOTIFICATIONS_PAGE_LIMIT;
        if ((hasMore && rows.length === 0) || (rows.length > 0 && fresh === 0)) {
          throw new Error('La bandeja de notificaciones llegó incompleta. Actualiza la bandeja.');
        }
        if (!hasMore) return items;
      }
      throw new ListTooLargeError();
    } catch (error) {
      check();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async getNotifications(
    params?: NotificationQueryParamsDto
  ): Promise<WorkshopNotification[]> {
    // MS1 ya filtra por destinatario: el rol no viaja (AUD-14) ni oculta avisos.
    const unreadOnly = (params?.solo_no_leidas ?? params?.unreadOnly) === true;
    return this.withContract(
      async () => filterNotificationsByParams(
        await this.fetchContractNotifications(unreadOnly),
        params
      ),
      () => this.buildDerivedFallbackNotifications(params)
    );
  }

  async getUnreadCount(params?: NotificationQueryParamsDto): Promise<number> {
    const narrowed = Boolean(
      params?.categoria ?? params?.category ?? params?.orden_id ?? params?.orderId
    );
    return this.withContract(
      async () => {
        if (!narrowed) {
          const response = await this.requestPage(0, 1, false);
          const unread = headerCount(response.headers, 'X-Notificaciones-No-Leidas');
          if (unread !== null) return unread;
        }
        const unreadItems = await this.fetchContractNotifications(true);
        return filterNotificationsByParams(unreadItems, { ...params, unreadOnly: true }).length;
      },
      async () => (await this.buildDerivedFallbackNotifications({ ...params, unreadOnly: true })).length
    );
  }

  async markAsRead(id: string | number): Promise<void> {
    if (!this.contractEnabled || this.contractStatus === 'unavailable_fallback') {
      const targetId = String(id);
      this.readFallbackIds.add(targetId);
      const all = await this.buildDerivedFallbackNotifications();
      if (!all.some((item) => item.id === targetId)) {
        this.readFallbackIds.delete(targetId);
        throw new ServiceError({
          message: 'El aviso o notificación solicitado no existe.',
          status: HTTP_STATUS.NOT_FOUND,
          code: 'NOTIFICATION_NOT_FOUND',
          domain: 'notifications',
        });
      }
      return;
    }

    // Contrato 3.1.0: PATCH /notificaciones/{id}/leer → 204 sin cuerpo.
    await apiClient.patch(`${ENV.ROUTES.NOTIFICATIONS}/${parseNotificationId(id)}/leer`);
  }

  async markAllAsRead(): Promise<void> {
    if (!this.contractEnabled || this.contractStatus === 'unavailable_fallback') {
      const unread = await this.buildDerivedFallbackNotifications({ unreadOnly: true });
      for (const item of unread) {
        this.readFallbackIds.add(item.id);
      }
      return;
    }

    // Contrato 3.1.0: PATCH /notificaciones/leer-todas → 204 sin cuerpo.
    await apiClient.patch(`${ENV.ROUTES.NOTIFICATIONS}/leer-todas`);
  }
}

/**
 * Servicio de Avisos y Notificaciones con soporte para:
 * - Avisos tipados (`Notice[]`) desde los contratos reales de MS2 y MS3 (`getNotices()`).
 * - Contrato `/api/notificaciones` o derivación operativa (`getNotifications()`).
 */
export class NotificationsService {
  private adapter: NotificationServiceAdapter;
  private readonly mockAdapter: MockNotificationAdapter;
  private readonly realAdapter: RealNotificationAdapter;

  constructor(customAdapter?: NotificationServiceAdapter) {
    this.mockAdapter = new MockNotificationAdapter(mockNotifications, 0);
    this.realAdapter = new RealNotificationAdapter();
    this.adapter =
      customAdapter ?? (USE_MOCKS ? this.mockAdapter : this.realAdapter);
  }

  setAdapter(adapter: NotificationServiceAdapter): void {
    this.adapter = adapter;
  }

  useMockAdapter(): MockNotificationAdapter {
    this.adapter = this.mockAdapter;
    return this.mockAdapter;
  }

  useRealAdapter(
    options?: RealNotificationAdapterOptions
  ): RealNotificationAdapter {
    if (options?.contractEnabled !== undefined) {
      this.realAdapter.setContractEnabled(options.contractEnabled);
    }
    this.adapter = this.realAdapter;
    return this.realAdapter;
  }

  resetMocks(): void {
    this.mockAdapter.resetMocks(mockNotifications, mockNotices);
  }

  getContractStatus(): NotificationContractStatus {
    return this.adapter.getContractStatus();
  }

  /**
   * Consulta los avisos tipados (`Notice[]`) provenientes de los endpoints reales
   * de MS2 (`/ordenes/cancelaciones/pendientes`, `/ordenes/configuracion/capacidad/mecanicos`,
   * `/ordenes/configuracion/capacidad/ingresos-diarios`) y MS3 (`/inventario/alertas`).
   */
  async getNotices(): Promise<Notice[]> {
    try {
      return await this.adapter.getNotices();
    } catch (error: unknown) {
      throw normalizeNotificationServiceError(
        error,
        'No fue posible consultar los avisos del taller.'
      );
    }
  }

  /**
   * Obtiene la lista de avisos/notificaciones del taller.
   * Si el contrato `/api/notificaciones` está disponible lo consume; de lo contrario
   * deriva avisos operativos desde órdenes, presupuestos y repuestos.
   */
  async getNotifications(
    params?: NotificationQueryParamsDto
  ): Promise<WorkshopNotification[]> {
    try {
      return await this.adapter.getNotifications(params);
    } catch (error: unknown) {
      throw normalizeNotificationServiceError(
        error,
        'No fue posible consultar los avisos y notificaciones.'
      );
    }
  }

  /**
   * Obtiene el total de avisos no leídos para el usuario o rol actual.
   */
  async getUnreadCount(params?: NotificationQueryParamsDto): Promise<number> {
    try {
      return await this.adapter.getUnreadCount(params);
    } catch (error: unknown) {
      throw normalizeNotificationServiceError(
        error,
        'No fue posible obtener el conteo de avisos pendientes.'
      );
    }
  }

  /**
   * Marca un aviso/notificación individual como leído.
   */
  async markAsRead(id: string | number): Promise<void> {
    try {
      return await this.adapter.markAsRead(id);
    } catch (error: unknown) {
      throw normalizeNotificationServiceError(
        error,
        'No fue posible marcar el aviso como leído.'
      );
    }
  }

  /**
   * Marca todos los avisos pendientes como leídos.
   */
  async markAllAsRead(): Promise<void> {
    try {
      return await this.adapter.markAllAsRead();
    } catch (error: unknown) {
      throw normalizeNotificationServiceError(
        error,
        'No fue posible marcar los avisos como leídos.'
      );
    }
  }
}

export const notificationsService = new NotificationsService();
export { NotificationsService as NotificationService };
