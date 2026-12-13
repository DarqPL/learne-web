import { http } from './client'
import type {
  OrderResponse,
  PlanCode,
  StudentPlan,
  SubscriptionSummaryResponse,
} from './types'

export interface CheckoutCouponRequest {
  couponCode?: string | null
}

export interface CheckoutPlanRequest extends CheckoutCouponRequest {
  upgradeNow?: boolean
}

export function checkoutCourse(courseId: number, request?: CheckoutCouponRequest) {
  return http.post<OrderResponse>(`/api/student/checkout/course/${courseId}`, request ?? {})
}

export function checkoutPlan(planCode: PlanCode, request?: CheckoutPlanRequest) {
  return http.post<OrderResponse>(`/api/student/checkout/plans/${planCode}`, request ?? {})
}

export function getStudentPlans() {
  return http.get<StudentPlan[]>('/api/student/plans')
}

export function getStudentOrder(publicId: string) {
  return http.get<OrderResponse>(`/api/student/orders/${publicId}`)
}

export function getStudentSubscription() {
  return http.get<SubscriptionSummaryResponse>('/api/student/subscription')
}

export function upgradePlanNow(subscriptionId: number) {
  return http.post<SubscriptionSummaryResponse>(`/api/student/subscriptions/${subscriptionId}/upgrade-now`, {})
}
