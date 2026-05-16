'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useOrg } from "@/context/OrgContext";
import { useTranslation } from "@/components/I18nContext";
import { Button } from "@/components/ui/Button";

export default function UsersPage() {
  const { selectedOrg, currentPlan } = useOrg();
  const { t } = useTranslation();
  const router = useRouter();

  const handleAddUserClick = () => {
    const isFreePlan = currentPlan === "free";
    const users2 = [
      { name: "Ahmed", email: "ahmed@test.com", role: "Admin", org: "Company A" },
      { name: "Sara", email: "sara@test.com", role: "Manager", org: "Company B" },
      { name: "John", email: "john@test.com", role: "Driver", org: "Company A" },
      { name: "Emma", email: "emma@test.com", role: "Manager", org: "Company A" },
      { name: "Mike", email: "mike@test.com", role: "Admin", org: "Company A" },
      { name: "Lisa", email: "lisa@test.com", role: "Driver", org: "Company A" },
      { name: "Tom", email: "tom@test.com", role: "Manager", org: "Company B" },
    ];
    const filtered = users2.filter((u) => u.org === selectedOrg);
    if (isFreePlan && filtered.length >= 5) {
      alert(t("userLimitReachedAlert"));
      return;
    }
  };

  const [users] = useState([
    { name: "Ahmed", email: "ahmed@test.com", role: "Admin", org: "Company A" },
    { name: "Sara", email: "sara@test.com", role: "Manager", org: "Company B" },
    { name: "John", email: "john@test.com", role: "Driver", org: "Company A" },
    { name: "Emma", email: "emma@test.com", role: "Manager", org: "Company A" },
    { name: "Mike", email: "mike@test.com", role: "Admin", org: "Company A" },
    { name: "Lisa", email: "lisa@test.com", role: "Driver", org: "Company A" },
    { name: "Tom", email: "tom@test.com", role: "Manager", org: "Company B" },
  ]);

  const filteredUsers = users.filter((u) => u.org === selectedOrg);
  const isFreePlan = currentPlan === "free";
  const canAddUser = !isFreePlan || filteredUsers.length < 5;

  return (
    <div>
      {/* 🟢 العنوان */}
      <h1 className="text-2xl font-bold mb-6">
        {t("usersManagement")}
      </h1>

      {/* 🟢 زر */}
      <Button
        variant={canAddUser ? 'primary' : 'secondary'}
        size="sm"
        className="mb-4"
        disabled={!canAddUser}
        onClick={handleAddUserClick}
        title={!canAddUser ? t("userLimitReached") : ""}
      >
        {t("addUser")}
      </Button>
      {isFreePlan && filteredUsers.length >= 5 && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-indigo-800">
          <span>Upgrade to Pro to add more users.</span>
          {currentPlan !== "pro" && (
            <button
              onClick={() => router.push("/admin/billing")}
              className="ml-4 inline-flex items-center gap-1.5 rounded-md bg-indigo-500 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-600 active:scale-95 transition-all"
            >
              ⚡ Upgrade to Pro
            </button>
          )}
        </div>
      )}

      {/* 🟢 جدول */}
      <table className="w-full bg-[var(--card)] rounded-xl overflow-hidden shadow">
        <thead className="bg-[var(--bg)] border-b border-[var(--border)] text-[var(--muted)]">
          <tr>
            <th className="p-3">{t("name")}</th>
            <th className="p-3">{t("email")}</th>
            <th className="p-3">{t("role")}</th>
            <th className="p-3">{t("organization")}</th>
          </tr>
        </thead>

        <tbody>
          {filteredUsers.map((user) => (
            <tr key={user.email} className="border-t border-[var(--border)] hover:bg-[var(--hover-overlay)] transition-colors">
              <td className="p-3">{user.name}</td>
              <td className="p-3">{user.email}</td>
              <td className="p-3">{user.role}</td>
              <td className="p-3">{user.org}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}