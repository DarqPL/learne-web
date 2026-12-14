import { http } from './client'
import type {
  AdminContentPendingCounts,
  AdminCourseCoverReviewDetail,
  AdminCourseCoverReviewSummary,
  AdminCourseVisibilityRequest,
  AdminReviewCourseDetail,
  AdminReviewCourseSummary,
  CursorPage,
  RejectContentRequest,
} from './types'

const base = '/api/admin/content'

export function getAdminContentPendingCounts() {
  return http.get<AdminContentPendingCounts>(`${base}/pending-counts`)
}

export function listPendingReviewCourses() {
  return http.get<AdminReviewCourseSummary[]>(`${base}/courses/pending`)
}

export function getReviewCourse(courseId: number) {
  return http.get<AdminReviewCourseDetail>(`${base}/courses/${courseId}`)
}

export function approveReviewCourse(courseId: number) {
  return http.post<AdminReviewCourseDetail>(`${base}/courses/${courseId}/approve`, {})
}

export function rejectReviewCourse(courseId: number, payload: RejectContentRequest) {
  return http.post<AdminReviewCourseDetail>(`${base}/courses/${courseId}/reject`, payload)
}

export function listPendingCourseCoverReviews(params?: { size?: number; cursor?: string }) {
  return http.get<CursorPage<AdminCourseCoverReviewSummary>>(`${base}/course-covers/pending`, { params })
}

export function getCourseCoverReview(reviewId: number) {
  return http.get<AdminCourseCoverReviewDetail>(`${base}/course-covers/${reviewId}`)
}

export function approveCourseCoverReview(reviewId: number) {
  return http.post<AdminCourseCoverReviewDetail>(`${base}/course-covers/${reviewId}/approve`, {})
}

export function rejectCourseCoverReview(reviewId: number, payload: RejectContentRequest) {
  return http.post<AdminCourseCoverReviewDetail>(`${base}/course-covers/${reviewId}/reject`, payload)
}

export function listPendingCourseVisibilityRequests() {
  return http.get<AdminCourseVisibilityRequest[]>(`${base}/course-visibility-requests/pending`)
}

export function approveCourseVisibilityRequest(requestId: number) {
  return http.post<AdminCourseVisibilityRequest>(`${base}/course-visibility-requests/${requestId}/approve`, {})
}

export function rejectCourseVisibilityRequest(requestId: number, payload: RejectContentRequest) {
  return http.post<AdminCourseVisibilityRequest>(`${base}/course-visibility-requests/${requestId}/reject`, payload)
}
