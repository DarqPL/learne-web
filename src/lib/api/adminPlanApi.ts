import { http } from './client'
import type {
  AdminPlanAssignmentPreview,
  AdminPlanAssignmentPreviewRequest,
  AdminPlanAssignmentRequest,
  AdminPlanCatalogItem,
  AdminStudentPlanHistory,
  PlanCode,
  PlanPriceHistory,
} from './types'

const base = '/api/admin/plans'

export interface UpdatePlanPricePayload {
  priceVnd: number
  reason: string
}

export interface AdminCancelSubscriptionPayload {
  reason: string
}

export function adminListPlans() {
  return http.get<AdminPlanCatalogItem[]>(base)
}

export function adminUpdatePlanPrice(planCode: PlanCode, payload: UpdatePlanPricePayload) {
  return http.put<AdminPlanCatalogItem>(`${base}/${planCode}`, payload)
}

export function adminListPlanPriceHistory(planCode: PlanCode, limit = 50) {
  return http.get<PlanPriceHistory[]>(`${base}/${planCode}/price-history`, { params: { limit } })
}

export function adminPreviewPlanAssignment(userId: number, payload: AdminPlanAssignmentPreviewRequest) {
  return http.post<AdminPlanAssignmentPreview>(`/api/admin/students/${userId}/subscriptions/preview`, payload)
}

export function adminAssignPlan(userId: number, payload: AdminPlanAssignmentRequest) {
  return http.post<AdminStudentPlanHistory>(`/api/admin/students/${userId}/subscriptions`, payload)
}

export function adminCancelSubscription(userId: number, subscriptionId: number, payload: AdminCancelSubscriptionPayload) {
  return http.post<AdminStudentPlanHistory>(
    `/api/admin/students/${userId}/subscriptions/${subscriptionId}/cancel`,
    payload,
  )
}
