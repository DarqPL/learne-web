import { http } from './client'
import type {
  ApiMessageResponse,
  CreateTeacherStudentRequest,
  InvitationDelivery,
  NumberedPage,
  TeacherStudentSummary,
  UpdateTeacherStudentEmailRequest,
} from './types'

export function listTeacherStudents(params?: { page?: number; size?: number; q?: string }) {
  return http.get<NumberedPage<TeacherStudentSummary>>('/api/teacher/students', { params })
}

export function createTeacherStudent(payload: CreateTeacherStudentRequest) {
  return http.post<TeacherStudentSummary>('/api/teacher/students', payload)
}

export function correctTeacherStudentEmail(studentId: number, payload: UpdateTeacherStudentEmailRequest) {
  return http.patch<TeacherStudentSummary>(`/api/teacher/students/${studentId}/email`, payload)
}

export function lockTeacherStudent(studentId: number) {
  return http.post<ApiMessageResponse>(`/api/teacher/students/${studentId}/lock`)
}

export function unlockTeacherStudent(studentId: number) {
  return http.post<ApiMessageResponse>(`/api/teacher/students/${studentId}/unlock`)
}

export function resendTeacherStudentInvitation(studentId: number) {
  return http.post<InvitationDelivery>(`/api/teacher/students/${studentId}/invitation/resend`)
}
