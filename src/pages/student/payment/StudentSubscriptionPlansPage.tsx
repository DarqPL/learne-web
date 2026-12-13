import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Crown, FileQuestion, Gem, Sparkles, TriangleAlert } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Alert, AlertDescription, AlertTitle } from '../../../components/shadcn/ui/alert'
import { Badge } from '../../../components/shadcn/ui/badge'
import { Button } from '../../../components/shadcn/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/shadcn/ui/card'
import { Checkbox } from '../../../components/shadcn/ui/checkbox'
import { Field, FieldLabel } from '../../../components/shadcn/ui/field'
import { Input } from '../../../components/shadcn/ui/input'
import { Label } from '../../../components/shadcn/ui/label'
import { Skeleton } from '../../../components/shadcn/ui/skeleton'
import { getApiErrorMessage } from '../../../lib/api/client'
import {
  checkoutPlan,
  getStudentPlans,
  getStudentSubscription,
  type CheckoutPlanRequest,
} from '../../../lib/api/studentMonetizationApi'
import type { PlanCode, StudentPlan, SubscriptionSummaryResponse } from '../../../lib/api/types'
import { formatVnd } from './paymentUtils'
import { StudentPlanUpgradeOffer } from './StudentPlanUpgradeOffer'

const plans: Array<{
  code: PlanCode
  name: string
  description: string
  features: string[]
  icon: typeof Crown
}> = [
  {
    code: 'VIP',
    name: 'VIP',
    description: 'Mở khóa khóa học trả phí theo hạn mức trình độ, hiệu lực 30 ngày.',
    features: [
      'A2: chọn tối đa 2 khóa trả phí',
      'Mỗi trình độ B1, B2, C1, C2: tối đa 1 khóa',
      '50 lượt AI mỗi ngày',
      'Đổi khóa đã chọn nếu chưa có hoạt động học',
    ],
    icon: Crown,
  },
  {
    code: 'PRO',
    name: 'PRO',
    description: 'Mở khóa toàn bộ khóa học trả phí đã duyệt trong 30 ngày.',
    features: [
      'Truy cập mọi khóa học trả phí đã duyệt',
      'Đăng ký từng khóa để bắt đầu học',
      '150 lượt AI mỗi ngày',
      'Hiệu lực 30 ngày',
    ],
    icon: Sparkles,
  },
  {
    code: 'PRO_PLUS',
    name: 'Pro+',
    description: 'Gói ưu đãi dành riêng cho học viên do giảng viên tạo, quyền lợi như PRO.',
    features: [
      'Quyền truy cập khóa học như PRO',
      '150 lượt AI mỗi ngày',
      'Chỉ dành cho tài khoản do giảng viên tạo',
      'Giá ưu đãi, hiệu lực 30 ngày',
    ],
    icon: Gem,
  },
]

function formatPlanDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

export function StudentSubscriptionPlansPage() {
  const navigate = useNavigate()
  const [checkoutPlanCode, setCheckoutPlanCode] = useState<PlanCode | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [catalog, setCatalog] = useState<StudentPlan[] | null>(null)
  const [subscription, setSubscription] = useState<SubscriptionSummaryResponse | null>(null)
  const [subscriptionLoading, setSubscriptionLoading] = useState(true)
  const [upgradeNow, setUpgradeNow] = useState(false)
  const [planCouponCodes, setPlanCouponCodes] = useState<Record<PlanCode, string>>({ VIP: '', PRO: '', PRO_PLUS: '' })
  const mountedRef = useRef(true)
  const requestSeq = useRef(0)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setSubscriptionLoading(true)
      const [catalogResult, summaryResult] = await Promise.allSettled([getStudentPlans(), getStudentSubscription()])
      if (cancelled) return

      if (catalogResult.status === 'fulfilled') {
        setCatalog(catalogResult.value.data)
        setCatalogError(null)
      } else {
        setCatalog(null)
        setCatalogError(getApiErrorMessage(catalogResult.reason, 'Không thể tải giá gói học.'))
      }

      if (summaryResult.status === 'fulfilled') {
        setSubscription(summaryResult.value.data)
        setSummaryError(null)
      } else {
        setSummaryError(getApiErrorMessage(summaryResult.reason, 'Không thể tải gói đang hoạt động.'))
      }

      setSubscriptionLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const refreshSummary = useCallback(async () => {
    try {
      const response = await getStudentSubscription()
      if (!mountedRef.current) return
      setSubscription(response.data)
      setSummaryError(null)
    } catch (err) {
      if (!mountedRef.current) return
      setSummaryError(getApiErrorMessage(err, 'Không thể tải gói đang hoạt động.'))
    }
  }, [])

  const catalogReady = catalog !== null && catalogError === null
  const summaryReady = summaryError === null
  const activePlanCodes = new Set((subscription?.activePlans ?? []).map((item) => item.planCode))
  const upcomingPlansByCode = new Map((subscription?.upcomingPlans ?? []).map((item) => [item.planCode, item]))

  async function handleCheckoutPlan(planCode: PlanCode) {
    if (checkoutPlanCode || !catalogReady || !summaryReady) return
    const isActive = activePlanCodes.has(planCode) || subscription?.planCode === planCode
    const isQueued = upcomingPlansByCode.has(planCode)
    if (isActive || isQueued) return

    const seq = requestSeq.current + 1
    requestSeq.current = seq
    setCheckoutPlanCode(planCode)
    setError(null)
    setInfo(null)
    try {
      const couponCode = planCouponCodes[planCode].trim()
      const request: CheckoutPlanRequest = {}
      if (couponCode) request.couponCode = couponCode
      if (planCode === 'PRO' && upgradeNow && subscription?.canUpgradeVipToProOnCheckout) request.upgradeNow = true
      const response = await checkoutPlan(planCode, request)
      if (!mountedRef.current || requestSeq.current !== seq) return
      const order = response.data
      if (order.status === 'PENDING_PAYMENT' && order.paymentProvider === 'SEPAY') {
        navigate(`/student/payment/orders/${order.publicId}`)
        return
      }
      if (order.status === 'PAID') {
        setInfo('Gói học đã được kích hoạt.')
        return
      }
      setError('Đơn thanh toán chưa sẵn sàng. Vui lòng thử lại sau.')
    } catch (err) {
      if (!mountedRef.current || requestSeq.current !== seq) return
      setError(getApiErrorMessage(err, 'Không thể tạo đơn gói học.'))
    } finally {
      if (mountedRef.current && requestSeq.current === seq) setCheckoutPlanCode(null)
    }
  }

  const visiblePlans = plans.filter((plan) => plan.code !== 'PRO_PLUS' || subscription?.proPlusEligible === true)
  const priceByCode = new Map((catalog ?? []).map((item) => [item.planCode, item.priceVnd]))

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50 to-violet-50 p-6 shadow-sm sm:p-8">
        <Badge variant="outline" className="border-indigo-200 bg-white text-indigo-700">
          <Crown aria-hidden="true" />
          Gói học
        </Badge>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">Chọn gói học phù hợp</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600 sm:text-base">
          Tạo đơn thanh toán SEPAY và hoàn tất chuyển khoản trên trang hướng dẫn thanh toán.
        </p>
      </section>

      {error ? (
        <Alert variant="destructive" className="border-red-200 bg-red-50">
          <FileQuestion aria-hidden="true" />
          <AlertTitle>Không thể tạo đơn thanh toán</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
          <CheckCircle2 aria-hidden="true" />
          <AlertTitle>Đã kích hoạt</AlertTitle>
          <AlertDescription className="text-emerald-700">{info}</AlertDescription>
        </Alert>
      ) : null}
      {catalogError ? (
        <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>Không thể tải giá gói học</AlertTitle>
          <AlertDescription className="text-red-700">
            {catalogError} Giá gói học tạm thời không hiển thị và bạn chưa thể tạo đơn. Vui lòng thử lại sau.
          </AlertDescription>
        </Alert>
      ) : null}
      {summaryError ? (
        <Alert variant="destructive" className="border-red-200 bg-red-50 text-red-800">
          <FileQuestion aria-hidden="true" />
          <AlertTitle>Không thể tải gói đang hoạt động</AlertTitle>
          <AlertDescription className="text-red-700">
            {summaryError} Trạng thái gói học chưa xác định nên bạn chưa thể tạo đơn. Vui lòng thử lại sau.
          </AlertDescription>
        </Alert>
      ) : null}

      <section aria-label="Gói hiện tại">
        {subscriptionLoading ? (
          <Card className="border-indigo-100 bg-white shadow-sm">
            <CardContent className="space-y-3">
              <Badge variant="outline" className="border-indigo-200 bg-white text-indigo-700">
                Gói hiện tại
              </Badge>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-64" />
            </CardContent>
          </Card>
        ) : subscription?.planCode ? (
          <Card className="border-indigo-100 bg-white shadow-sm">
            <CardContent className="space-y-3">
              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                <CheckCircle2 aria-hidden="true" />
                Gói hiện tại
              </Badge>
              <p className="text-lg font-bold text-gray-950">{plans.find((item) => item.code === subscription.planCode)?.name ?? subscription.planCode}</p>
              <p className="text-sm text-gray-600">
                Mã gói: {subscription.planCode} · Hiệu lực: {subscription.startsAt ?? '—'} – {subscription.endsAt ?? '—'}
              </p>
              <p className="text-sm text-gray-600">
                AI đã dùng hôm nay: {subscription.aiUsedToday}/{subscription.aiDailyLimit}
              </p>
              {subscription.planCode === 'VIP' ? (
                <Button asChild variant="outline" size="sm">
                  <Link to="/student/vip">Quản lý khóa VIP</Link>
                </Button>
              ) : null}
              {subscription.upgradeOffer ? (
                <StudentPlanUpgradeOffer
                  offer={subscription.upgradeOffer}
                  onUpgraded={() => {
                    setInfo('Đã kích hoạt PRO ngay.')
                    void refreshSummary()
                  }}
                />
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <Card className="border-indigo-100 bg-white shadow-sm">
            <CardContent className="space-y-2">
              <Badge variant="outline" className="border-indigo-200 bg-white text-indigo-700">
                Gói hiện tại
              </Badge>
              <p className="text-sm text-gray-600">Chưa có gói đang hoạt động</p>
            </CardContent>
          </Card>
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {visiblePlans.map((plan) => {
          const Icon = plan.icon
          const loading = checkoutPlanCode === plan.code
          const isActive = activePlanCodes.has(plan.code) || subscription?.planCode === plan.code
          const upcomingPlan = upcomingPlansByCode.get(plan.code)
          const isQueued = !isActive && upcomingPlan !== undefined
          const priceVnd = priceByCode.get(plan.code)
          const checkoutDisabled = isActive || isQueued || !catalogReady || !summaryReady || (checkoutPlanCode !== null && !loading)
          const couponDisabled = isActive || isQueued || !catalogReady || !summaryReady || checkoutPlanCode !== null

          return (
            <Card key={plan.code} className="border-indigo-100 bg-white shadow-sm">
              <CardHeader>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Icon aria-hidden="true" className="h-6 w-6" />
                </div>
                <CardTitle className="flex items-baseline justify-between gap-3">
                  <span>{plan.name}</span>
                  {catalogReady && priceVnd !== undefined ? (
                    <span className="text-xl font-bold text-indigo-700">{formatVnd(priceVnd)}</span>
                  ) : null}
                </CardTitle>
                <p className="text-sm leading-6 text-gray-600">{plan.description}</p>
              </CardHeader>
              <CardContent className="space-y-5">
                <ul className="space-y-3 text-sm text-gray-700">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {plan.code === 'PRO' && subscription?.canUpgradeVipToProOnCheckout ? (
                  <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-3">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="upgrade-vip-to-pro"
                        checked={upgradeNow}
                        disabled={couponDisabled}
                        onCheckedChange={(checked) => setUpgradeNow(checked === true)}
                      />
                      <Label htmlFor="upgrade-vip-to-pro" className="text-sm font-semibold leading-5 text-red-800">
                        Kích hoạt PRO ngay khi thanh toán
                      </Label>
                    </div>
                    <p className="text-xs leading-5 text-red-700">
                      {subscription.endsAt
                        ? `Gói VIP hiện tại kết thúc ngày ${formatPlanDate(subscription.endsAt)} sẽ bị hủy và không được hoàn tiền.`
                        : 'Gói VIP còn lại sẽ bị hủy và không được hoàn tiền.'}
                    </p>
                  </div>
                ) : null}
                <Field>
                  <FieldLabel htmlFor={`coupon-${plan.code}`}>Mã giảm giá cho {plan.name}</FieldLabel>
                  <Input
                    id={`coupon-${plan.code}`}
                    placeholder="Nhập mã giảm giá"
                    autoComplete="off"
                    value={planCouponCodes[plan.code]}
                    disabled={couponDisabled}
                    onChange={(event) => setPlanCouponCodes((prev) => ({ ...prev, [plan.code]: event.target.value }))}
                  />
                </Field>
                <Button
                  className="w-full"
                  loading={loading}
                  disabled={checkoutDisabled}
                  onClick={() => void handleCheckoutPlan(plan.code)}
                >
                  {isActive
                    ? `Đang dùng ${plan.name}`
                    : isQueued && upcomingPlan
                      ? `Đã mua, bắt đầu ${formatPlanDate(upcomingPlan.startsAt)}`
                      : `Chọn gói ${plan.name}`}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </section>
    </div>
  )
}
