import type { Metadata } from "next";
import { Suspense } from "react";
import { TopLevelPage } from "@/components/layout/page-header";
import { SimilesView } from "@/components/similes/similes-view";

export const metadata: Metadata = { title: "비유 색인" };

export default function SimilesPage() {
  return (
    <TopLevelPage
      title="비유 색인"
      description="Access to Insight 비유 색인으로 찾아보는 경전 속 비유"
    >
      {/* 고른 비유(?s=)는 브라우저에서 읽으므로 정적 빌드에서는 Suspense 로 감싼다 */}
      <Suspense>
        <SimilesView />
      </Suspense>
    </TopLevelPage>
  );
}
