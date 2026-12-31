import { Suspense } from "react";
import ForgotPassword from "@/features/auth/component/ForgotPassword";

export default function page() {
  return (
    <Suspense fallback={null}>
      <ForgotPassword />
    </Suspense>
  );
}
