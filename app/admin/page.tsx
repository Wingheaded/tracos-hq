import { ApprovalsScreen } from "@/components/approvals-screen";

export default function AdminPage() {
  return <ApprovalsScreen allowTestApproval={process.env.NODE_ENV !== "production"} />;
}
