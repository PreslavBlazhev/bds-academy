import { notFound } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-ui";
import { ResourceForm } from "@/components/admin/resource-form";
import { Alert } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { requirePermission } from "@/lib/auth/current";
import { getResource } from "@/features/admin/resource-defs";
import { formValues, getResourceRow, relationOptions } from "@/features/admin/resource-data";
import { deleteResourceAction } from "@/features/admin/resource-actions";
import { formatDateTime } from "@/lib/format";

export default async function ResourceEdit({ params, searchParams }: { params: Promise<{ resource: string; id: string }>; searchParams: Promise<{ saved?: string; notice?: string }> }) {
  const { resource, id: rawId } = await params;
  const def = getResource(resource);
  if (!def) notFound();
  await requirePermission(def.permission);
  const sp = await searchParams;
  const isNew = rawId === "new";
  const id = decodeURIComponent(rawId);
  const row = isNew ? null : await getResourceRow(def, id);
  if (!isNew && !row) notFound();
  if (isNew && def.key === "email-templates") notFound();
  const relations = await relationOptions(def.fields);
  const title = isNew ? `Нов ${def.singular}` : String(row?.[def.titleField] ?? def.singular);
  const publicPath = row && def.publicPath ? def.publicPath(row) : null;
  return (
    <div className="max-w-4xl">
      <AdminHeader
        back={{ href: `/admin/r/${def.key}`, label: def.label }}
        title={title}
        description={row?.updatedAt ? `Последна промяна: ${formatDateTime(row.updatedAt as Date)}` : undefined}
        actions={publicPath ? <LinkButton href={publicPath} variant="outline" size="sm" target="_blank"><ExternalLink className="h-4 w-4" aria-hidden /> Преглед в сайта</LinkButton> : null}
      />
      {sp.saved && <Alert tone="success" className="mb-4">Записът е създаден.</Alert>}
      {sp.notice && <Alert tone="warning" className="mb-4">{sp.notice.slice(0, 200)}</Alert>}
      {Boolean(row?.isDemo) && <Alert tone="info" className="mb-4">Това е демо запис. Може да бъде премахнат с командата <code>npm run demo:remove</code>.</Alert>}
      <ResourceForm resource={def.key} id={isNew ? undefined : id} fields={def.fields} values={formValues(def.fields, row, def.defaults)} relations={relations} />
      {!isNew && def.key !== "email-templates" && (
        <form action={deleteResourceAction} className="mt-10 border-t border-line pt-6">
          <input type="hidden" name="_resource" value={def.key} />
          <input type="hidden" name="_id" value={id} />
          <ConfirmButton message={`Сигурни ли сте, че искате да изтриете „${title}“? Ако записът се използва, ще бъде архивиран.`} variant="danger" size="sm">
            <Trash2 className="h-4 w-4" aria-hidden /> Изтрий
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
