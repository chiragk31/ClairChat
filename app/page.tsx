import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ChatApp } from "@/components/ChatApp";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

async function AuthenticatedChat() {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const isAuthenticated = await verifySessionToken(token);

  if (!isAuthenticated) {
    redirect("/login");
  }

  return <ChatApp />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh w-full items-center justify-center bg-white text-sm text-slate-500 dark:bg-[#0d0f12] dark:text-zinc-400">
          Loading...
        </div>
      }
    >
      <AuthenticatedChat />
    </Suspense>
  );
}
