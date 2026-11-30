/**
 * Cliente del módulo RRHH. Vive dentro de la feature: la web no conoce la API
 * ni el token, solo el BFF (`/api/backend`) a través del SDK compartido.
 */

import { createClient, queryString } from '@fogoneria/sdk';
import type {
  ActualizarEmpleadoInput,
  ActualizarRolInput,
  Asistencia,
  BloqueTurno,
  CrearEmpleadoInput,
  CrearRolInput,
  Empleado,
  EstadoAsistencia,
  EstadoPozo,
  MarcacionInput,
  PozoPropina,
  PozoPropinaDetalle,
  PropinasDiaResumen,
  RolEmpresa,
  Turno,
  TurnoInput,
} from '@fogoneria/contracts/mod_staff';

type RawEmpleado = {
  id: string;
  nombre: string;
  sucursal_id: string;
  activo: boolean;
  en_turno?: boolean;
  rol_id?: string | null;
  roles_empresa?: { id?: string; nombre: string } | null;
};

type RawRol = {
  id: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  _count?: { empleados?: number };
};

type RawAsistencia = {
  id: string;
  empleado_id: string;
  fecha: string;
  estado: EstadoAsistencia;
  hora_entrada: string | null;
  hora_salida: string | null;
  fuente: string | null;
  empleados?: { id: string; nombre: string } | null;
};

type RawTurno = {
  id: string;
  fecha: string;
  bloque: BloqueTurno;
  empleados?: {
    id: string;
    nombre: string;
    roles_empresa?: { nombre: string } | null;
  } | null;
};

type RawPozo = {
  id: string;
  fecha: string;
  total: string | number;
  nro_beneficiarios: number;
  estado: EstadoPozo;
};

type RawPozoDetalle = RawPozo & {
  repartos_propinas?: Array<{
    empleado_id: string;
    monto: string | number;
    presente: boolean;
    empleados?: { id: string; nombre: string } | null;
  }>;
};

export const rrhhClient = createClient({ baseUrl: '/api/backend' });

export function toEmpleado(raw: RawEmpleado): Empleado {
  const rolId = raw.rol_id ?? raw.roles_empresa?.id;
  return {
    id: raw.id,
    nombre: raw.nombre,
    sucursalId: raw.sucursal_id,
    activo: raw.activo,
    rol: raw.roles_empresa?.nombre ?? null,
    ...(rolId !== undefined ? { rolId } : {}),
    ...(raw.en_turno !== undefined ? { enTurno: raw.en_turno } : {}),
  };
}

export function toRol(raw: RawRol): RolEmpresa {
  return {
    id: raw.id,
    nombre: raw.nombre,
    descripcion: raw.descripcion ?? null,
    activo: raw.activo,
    empleadosCount: raw._count?.empleados ?? 0,
  };
}

export function toAsistencia(raw: RawAsistencia): Asistencia {
  return {
    id: raw.id,
    empleadoId: raw.empleado_id,
    empleado: raw.empleados?.nombre ?? '',
    fecha: raw.fecha,
    estado: raw.estado,
    horaEntrada: raw.hora_entrada,
    horaSalida: raw.hora_salida,
    fuente: raw.fuente,
  };
}

export function toTurno(raw: RawTurno): Turno {
  const rol = raw.empleados?.roles_empresa?.nombre;
  return {
    id: raw.id,
    empleadoId: raw.empleados?.id ?? '',
    empleado: raw.empleados?.nombre ?? '',
    ...(rol !== undefined ? { rol } : {}),
    fecha: raw.fecha,
    bloque: raw.bloque,
  };
}

export function toPozo(raw: RawPozo): PozoPropina {
  return {
    id: raw.id,
    fecha: raw.fecha,
    total: Number(raw.total ?? 0),
    beneficiarios: raw.nro_beneficiarios,
    estado: raw.estado,
  };
}

export function toPozoDetalle(raw: RawPozoDetalle): PozoPropinaDetalle {
  return {
    ...toPozo(raw),
    repartos: (raw.repartos_propinas ?? []).map((r) => ({
      empleadoId: r.empleado_id,
      empleado: r.empleados?.nombre ?? 'Colaborador',
      monto: Number(r.monto ?? 0),
      presente: r.presente,
    })),
  };
}

export const rrhhApi = {
  async listEmpleados(
    params: { sucursalId?: string; activo?: boolean; signal?: AbortSignal } = {},
  ): Promise<Empleado[]> {
    const raw = await rrhhClient.get<RawEmpleado[]>(
      `/staff/employees${queryString({
        sucursalId: params.sucursalId,
        activo: params.activo === undefined ? undefined : String(params.activo),
      })}`,
      { signal: params.signal },
    );
    return raw.map(toEmpleado);
  },

  async listAsistencias(
    params: { sucursalId?: string; fecha?: string; signal?: AbortSignal } = {},
  ): Promise<Asistencia[]> {
    const raw = await rrhhClient.get<RawAsistencia[]>(
      `/staff/attendance${queryString({
        sucursalId: params.sucursalId,
        fecha: params.fecha,
      })}`,
      { signal: params.signal },
    );
    return raw.map(toAsistencia);
  },

  async marcar(input: MarcacionInput): Promise<Asistencia> {
    const raw = await rrhhClient.post<RawAsistencia>('/staff/attendance', input);
    return toAsistencia(raw);
  },

  async listTurnos(
    params: { sucursalId?: string; fecha?: string; signal?: AbortSignal } = {},
  ): Promise<Turno[]> {
    const raw = await rrhhClient.get<RawTurno[]>(
      `/staff/shifts${queryString({ sucursalId: params.sucursalId, fecha: params.fecha })}`,
      { signal: params.signal },
    );
    return raw.map(toTurno);
  },

  async crearTurno(input: TurnoInput): Promise<Turno> {
    const raw = await rrhhClient.post<RawTurno>('/staff/shifts', input);
    return toTurno(raw);
  },

  async quitarTurno(id: string): Promise<void> {
    await rrhhClient.delete<{ id: string }>(`/staff/shifts/${id}`);
  },

  async createEmpleado(input: CrearEmpleadoInput): Promise<Empleado> {
    const raw = await rrhhClient.post<RawEmpleado>('/staff/employees', input);
    return toEmpleado(raw);
  },

  async updateEmpleado(id: string, input: ActualizarEmpleadoInput): Promise<Empleado> {
    const raw = await rrhhClient.patch<RawEmpleado>(`/staff/employees/${id}`, input);
    return toEmpleado(raw);
  },

  async listRoles(params: { signal?: AbortSignal } = {}): Promise<RolEmpresa[]> {
    const raw = await rrhhClient.get<RawRol[]>('/staff/roles', { signal: params.signal });
    return raw.map(toRol);
  },

  async createRole(input: CrearRolInput): Promise<RolEmpresa> {
    const raw = await rrhhClient.post<RawRol>('/staff/roles', input);
    return toRol(raw);
  },

  async updateRole(id: string, input: ActualizarRolInput): Promise<RolEmpresa> {
    const raw = await rrhhClient.patch<RawRol>(`/staff/roles/${id}`, input);
    return toRol(raw);
  },

  async listPozos(
    params: { sucursalId?: string; fecha?: string; signal?: AbortSignal } = {},
  ): Promise<PozoPropina[]> {
    const raw = await rrhhClient.get<RawPozo[]>(
      `/staff/tips${queryString({ sucursalId: params.sucursalId, fecha: params.fecha })}`,
      { signal: params.signal },
    );
    return raw.map(toPozo);
  },

  async listPropinasPorTrabajador(
    params: { sucursalId?: string; fecha?: string; signal?: AbortSignal } = {},
  ): Promise<PropinasDiaResumen> {
    return rrhhClient.get<PropinasDiaResumen>(
      `/staff/tips/by-worker${queryString({ sucursalId: params.sucursalId, fecha: params.fecha })}`,
      { signal: params.signal },
    );
  },

  async getPozo(id: string, params: { signal?: AbortSignal } = {}): Promise<PozoPropinaDetalle> {
    const raw = await rrhhClient.get<RawPozoDetalle>(`/staff/tips/${id}`, {
      signal: params.signal,
    });
    return toPozoDetalle(raw);
  },

  async calcularPozo(input: { sucursalId?: string; fecha?: string }): Promise<PozoPropina> {
    const raw = await rrhhClient.post<RawPozo>('/staff/tips/calculate', input);
    return toPozo(raw);
  },

  async confirmarPozo(id: string): Promise<PozoPropina> {
    const raw = await rrhhClient.post<RawPozo>(`/staff/tips/${id}/confirm`, {});
    return toPozo(raw);
  },
};
