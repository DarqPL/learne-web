import { http } from './client'
import type { ApiMessageResponse, VipCourseSelection } from './types'

const base = '/api/student/vip/selections'

export function listVipSelections() {
  return http.get<VipCourseSelection[]>(base)
}

export function selectVipCourse(courseId: number, replaceSelectionId?: number) {
  return http.post<VipCourseSelection>(base, {
    courseId,
    ...(replaceSelectionId ? { replaceSelectionId } : {}),
  })
}

export function removeVipSelection(selectionId: number) {
  return http.delete<ApiMessageResponse>(`${base}/${selectionId}`)
}
