import { http } from './client'
import type {
  TeacherAttemptResultFilter,
  TeacherLessonAttemptsPage,
  TeacherQuizAttemptDetail,
} from './types'

export interface TeacherLessonAttemptsQuery {
  revisionId?: number
  q?: string
  from?: string
  to?: string
  result?: TeacherAttemptResultFilter
  page?: number
  size?: number
}

export function getTeacherLessonAttempts(courseId: number, lessonId: number, params?: TeacherLessonAttemptsQuery) {
  return http.get<TeacherLessonAttemptsPage>(`/api/teacher/courses/${courseId}/lessons/${lessonId}/attempts`, { params })
}

export function getTeacherQuizAttemptDetail(attemptId: number) {
  return http.get<TeacherQuizAttemptDetail>(`/api/teacher/quiz-attempts/${attemptId}`)
}
