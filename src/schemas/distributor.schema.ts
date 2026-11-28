import { z } from 'zod';
import { DISTRIBUTOR_TYPES } from '@/constants/distributor';

/** Una sola validación para el mismo catálogo contractual de MS3. */
export const distributorTypeSchema = z.enum(DISTRIBUTOR_TYPES);
