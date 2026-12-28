import { api } from "@/lib/api";
import type {
  Administrator,
  AdministratorResponse,
  AdministratorsResponse,
  UpdateAdministratorPayload,
} from "../types/administrators.types";

/**
 * GET /users/administrators
 * Lists all users with role="administrator".
 * Backend: user.controller.ts → getAllAdministrators
 */
export async function fetchAdministrators(): Promise<Administrator[]> {
  const { data } = await api.get<AdministratorsResponse>(
    "/users/administrators",
  );
  return data.data;
}

/**
 * PUT /users/:id
 * Updates a user. Restricted fields (password, role, refreshToken) are stripped server-side.
 * Backend: user.controller.ts → updateUser
 */
export async function updateAdministrator(
  id: string,
  payload: UpdateAdministratorPayload,
): Promise<Administrator> {
  const { data } = await api.put<AdministratorResponse>(
    `/users/${id}`,
    payload,
  );
  return data.data;
}

/** Convenience wrapper for toggling the active state. */
export async function setAdministratorState(
  id: string,
  state: "active" | "inactive",
): Promise<Administrator> {
  return updateAdministrator(id, { state });
}
