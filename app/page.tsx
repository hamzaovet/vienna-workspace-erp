import React from 'react'
import LandingContent from '@/app/components/landing/LandingContent'
import { getStorefrontProducts } from '@/app/lib/actions/products'
import { getCompanySettings } from '@/app/lib/actions/settings'

export const metadata = {
  title: "فيينا للأثاث والديكور | متعة الأثاث المكتبي",
  description: "المتخصصون في الأثاث المكتبي الفاخر. نصنع الفخامة بأعلى معايير الجودة لتناسب ذوقك الرفيع.",
}

export default async function LandingPage() {
  // Fetch storefront data
  const [products, settings] = await Promise.all([
    getStorefrontProducts(),
    getCompanySettings(),
  ])

  return (
    <main>
      <LandingContent products={products} settings={settings} />
    </main>
  )
}

