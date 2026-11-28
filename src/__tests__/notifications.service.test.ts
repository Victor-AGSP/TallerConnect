import { ROLES } from '@/constants/roles';
import {
  deriveWorkshopNotificationsFromDomain,
  mapNotificationResponse,
} from '@/mappers/notification.mapper';
import {
  cancellationRequestPayloads,
  dailyIntakeCapacityPayloads,
  mechanicCapacityPayloads,
  stockAlertPagePayload,
} from '@/mocks/payloads/notice.payload';
import { apiClient } from '@/services/api/client';
import { HTTP_STATUS } from '@/services/api/types';
import { budgetsService } from '@/services/budgets.service';
import {
  MockNotificationAdapter,
  NotificationsService,
  RealNotificationAdapter,
  ServiceError,
} from '@/services/notifications.service';
import { ordersService } from '@/services/orders.service';
import { partsService } from '@/services/parts.service';

jest.mock('@/services/api/client', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
  },
}));

describe('NotificationsService & Notification Adapters', () => {
  const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

  beforeEach(() => {
    jest.clearAllMocks();
    ordersService.useMockAdapter();
    ordersService.resetMocks();
    budgetsService.useMockAdapter();
    budgetsService.resetMocks();
    partsService.useMockAdapter();
    partsService.resetMocks();
  });

  afterEach(() => jest.restoreAllMocks());

  describe('mapNotificationResponse & deriveWorkshopNotificationsFromDomain', () => {
    it('mapea un DTO de notificación en español e inglés al modelo WorkshopNotification', () => {
      const mapped = mapNotificationResponse({
        notificacion_id: 42,
        titulo: 'Presupuesto aprobado',
        mensaje: 'El cliente aprobó el presupuesto #10.',
        categoria: 'presupuesto',
        prioridad: 'alta',
        leida: false,
        creado_en: '2026-03-30T12:00:00.000Z',
        rol_destino: 'administrador',
        orden_id: 124,
        presupuesto_id: 10,
      });

      expect(mapped).toEqual({
        id: '42',
        title: 'Presupuesto aprobado',
        message: 'El cliente aprobó el presupuesto #10.',
        category: 'budget_approval',
        priority: 'high',
        read: false,
        createdAt: '2026-03-30T12:00:00.000Z',
        targetRole: ROLES.ADMINISTRADOR,
        orderId: '124',
        vehicleId: null,
        budgetId: '10',
        partId: null,
      });
    });

    it('deriva avisos operativos desde órdenes, presupuestos pendientes y repuestos con bajo stock', async () => {
      const [orders, budgets, parts] = await Promise.all([
        ordersService.getOrders(),
        budgetsService.getBudgets(),
        partsService.getParts(),
      ]);

      const derived = deriveWorkshopNotificationsFromDomain({
        orders,
        budgets,
        parts,
      });

      expect(derived.length).toBeGreaterThan(0);
      expect(derived.some((n) => n.category === 'budget_approval')).toBe(true);
      expect(derived.some((n) => n.category === 'low_stock')).toBe(true);
    });
  });

  describe('MockNotificationAdapter', () => {
    it('permite consultar avisos de contrato (getNotices), filtrar notificaciones y marcar como leídas', async () => {
      const service = new NotificationsService(new MockNotificationAdapter());

      expect(service.getContractStatus()).toBe('mock');

      const contractNotices = await service.getNotices();
      expect(contractNotices.length).toBeGreaterThan(0);
      expect(contractNotices.some((n) => n.type === 'low_stock')).toBe(true);
      expect(
        contractNotices.some((n) => n.type === 'pending_cancellation')
      ).toBe(true);

      const all = await service.getNotifications();
      expect(all).toHaveLength(4);

      const unreadCountBefore = await service.getUnreadCount();
      expect(unreadCountBefore).toBe(3);

      const stockAlerts = await service.getNotifications({
        category: 'low_stock',
      });
      expect(stockAlerts).toHaveLength(1);
      expect(stockAlerts[0].id).toBe('not-002');

      await service.markAsRead('not-001');
      expect((await service.getNotifications()).find((n) => n.id === 'not-001')?.read).toBe(true);

      const unreadCountAfterOne = await service.getUnreadCount();
      expect(unreadCountAfterOne).toBe(2);

      await expect(service.markAllAsRead()).resolves.toBeUndefined();
      expect(await service.getUnreadCount()).toBe(0);
    });

    it('lanza ServiceError 404 al intentar marcar como leída una notificación inexistente', async () => {
      const service = new NotificationsService(new MockNotificationAdapter());

      await expect(service.markAsRead('not-999')).rejects.toMatchObject({
        name: 'ServiceError',
        status: HTTP_STATUS.NOT_FOUND,
        domain: 'notifications',
      });
    });
  });

  describe('RealNotificationAdapter (Contrato disponible vs Fallback derivado)', () => {
    it('conserva vacío real al derivar avisos sin datos operativos', async () => {
      jest.spyOn(ordersService, 'getOrders').mockResolvedValue([]);
      jest.spyOn(budgetsService, 'getBudgets').mockResolvedValue([]);
      jest.spyOn(partsService, 'getParts').mockResolvedValue([]);
      const service = new NotificationsService(new RealNotificationAdapter({ contractEnabled: false }));
      await expect(service.getNotifications()).resolves.toEqual([]);
    });

    it('propaga el fallo de un recurso derivado en vez de devolver avisos ficticios', async () => {
      jest.spyOn(ordersService, 'getOrders').mockRejectedValue(new ServiceError({
        message: 'MS2 no disponible', status: 503, domain: 'orders',
      }));
      const service = new NotificationsService(new RealNotificationAdapter({ contractEnabled: false }));
      await expect(service.getNotifications()).rejects.toMatchObject({ status: 503 });
    });

    it.each([401, 403, 502, 503])('no oculta HTTP %s de notificaciones mediante fallback', async (status) => {
      const orders = jest.spyOn(ordersService, 'getOrders');
      mockedApiClient.get.mockRejectedValueOnce(new ServiceError({
        message: 'Error del servicio', status, domain: 'notifications',
      }));
      const service = new NotificationsService(new RealNotificationAdapter({ contractEnabled: true }));
      await expect(service.getNotifications()).rejects.toMatchObject({ status });
      expect(orders).not.toHaveBeenCalled();
    });

    it('consume los 4 endpoints reales de avisos de MS2 y MS3 mediante getNotices()', async () => {
      const service = new NotificationsService(new RealNotificationAdapter());

      mockedApiClient.get
        .mockResolvedValueOnce({ data: stockAlertPagePayload } as never)
        .mockResolvedValueOnce({
          data: Object.values(cancellationRequestPayloads),
        } as never)
        .mockResolvedValueOnce({
          data: mechanicCapacityPayloads.sobreLimite,
        } as never)
        .mockResolvedValueOnce({
          data: dailyIntakeCapacityPayloads.cupoExcedido,
        } as never);

      const notices = await service.getNotices();

      expect(mockedApiClient.get).toHaveBeenCalledWith('/inventario/alertas', {
        skipSessionLogoutOn403: true,
      });
      expect(mockedApiClient.get).toHaveBeenCalledWith(
        '/ordenes/cancelaciones/pendientes',
        { skipSessionLogoutOn403: true }
      );
      expect(mockedApiClient.get).toHaveBeenCalledWith(
        '/ordenes/configuracion/capacidad/mecanicos',
        { skipSessionLogoutOn403: true }
      );
      expect(mockedApiClient.get).toHaveBeenCalledWith(
        '/ordenes/configuracion/capacidad/ingresos-diarios',
        { skipSessionLogoutOn403: true }
      );

      expect(notices.some((n) => n.type === 'low_stock')).toBe(true);
      expect(notices.some((n) => n.type === 'pending_cancellation')).toBe(true);
      expect(notices.some((n) => n.type === 'mechanics_over_limit')).toBe(true);
      expect(notices.some((n) => n.type === 'daily_intake_exceeded')).toBe(true);
    });

    it('consume GET /notificaciones, PATCH /notificaciones/{id}/leer y PATCH /notificaciones/leer-todas (contrato gateway 3.1.0) cuando está habilitado', async () => {
      const service = new NotificationsService(
        new RealNotificationAdapter({ contractEnabled: true })
      );

      // NotificacionRespuesta de MS1 (schemas/notificacion.py).
      mockedApiClient.get.mockResolvedValueOnce({
        data: [
          {
            notificacion_id: 101,
            tipo: 'orden.estado_cambiado',
            orden_id: 124,
            vehiculo_id: 12,
            titulo: 'Orden actualizada',
            mensaje: 'La orden 124 pasó a control de calidad.',
            ocurrido_en: '2026-03-30T14:59:00.000Z',
            creado_en: '2026-03-30T15:00:00.000Z',
            leida: false,
            leida_en: null,
          },
        ],
        headers: { 'x-notificaciones-total': '1' },
      } as never);

      const list = await service.getNotifications({
        role: ROLES.ADMINISTRADOR,
      });

      // AUD-14: el rol no viaja; MS1 pagina con limite/offset.
      expect(mockedApiClient.get).toHaveBeenCalledWith('/notificaciones', {
        params: { limite: 100, offset: 0 },
        skipSessionLogoutOn403: true,
        signal: expect.any(AbortSignal),
        __sessionGeneration: expect.any(Number),
      });
      expect(service.getContractStatus()).toBe('available');
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ id: '101', orderId: '124', category: 'order_status' });

      // 204 sin cuerpo.
      mockedApiClient.patch.mockResolvedValueOnce({ status: 204, data: '' } as never);
      await expect(service.markAsRead(101)).resolves.toBeUndefined();
      expect(mockedApiClient.patch).toHaveBeenCalledWith(
        '/notificaciones/101/leer'
      );

      mockedApiClient.patch.mockResolvedValueOnce({ status: 204, data: '' } as never);
      await expect(service.markAllAsRead()).resolves.toBeUndefined();
      expect(mockedApiClient.patch).toHaveBeenLastCalledWith(
        '/notificaciones/leer-todas'
      );
      expect(mockedApiClient.post).not.toHaveBeenCalled();
    });

    it('hace fallback elegante a avisos derivados cuando el endpoint /notificaciones devuelve 404 (contrato aún no publicado)', async () => {
      const service = new NotificationsService(
        new RealNotificationAdapter({ contractEnabled: true })
      );

      mockedApiClient.get.mockRejectedValueOnce(
        new ServiceError({
          message: 'Not Found',
          status: HTTP_STATUS.NOT_FOUND,
          code: 'NOT_FOUND',
          domain: 'notifications',
        })
      );

      const list = await service.getNotifications();

      expect(service.getContractStatus()).toBe('unavailable_fallback');
      expect(list.length).toBeGreaterThan(0);

      const firstId = list[0].id;
      await service.markAsRead(firstId);
      // El endpoint sigue sin publicarse: la nueva consulta vuelve a derivar.
      mockedApiClient.get.mockRejectedValueOnce(
        new ServiceError({
          message: 'Not Found',
          status: HTTP_STATUS.NOT_FOUND,
          code: 'NOT_FOUND',
          domain: 'notifications',
        })
      );
      const after = await service.getNotifications();
      expect(after.find((n) => n.id === firstId)?.read).toBe(true);
    });
  });
});
