import Link from 'next/link';
import { Building2, MessagesSquare, UserRound } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { MessageThread } from '@/components/portal/message-thread';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

export default async function DoctorMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, doctorProfileId } = await requireDoctor('/doctor/messages');
  const params = await searchParams;

  const practices = await prisma.doctorOrganization.findMany({
    where: { doctorProfileId, status: 'ACTIVE' },
    select: { organizationId: true },
  });

  const conversations = await prisma.conversation.findMany({
    where: { participants: { some: { userId: user.id } } },
    orderBy: { updatedAt: 'desc' },
    include: {
      organization: { select: { name: true, timezone: true } },
      organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
      messages: {
        orderBy: { createdAt: 'asc' },
        take: 100,
        include: {
          sender: { select: { id: true, name: true } },
          files: {
            where: { OR: [{ data: { not: null } }, { fileObject: { is: { status: 'READY' } } }] },
            select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
          },
        },
      },
    },
  });

  const selectedId = typeof params.c === 'string' ? params.c : conversations[0]?.id;
  const selected = conversations.find((conversation) => conversation.id === selectedId) ?? conversations[0];
  const practiceIds = new Set(practices.map((item) => item.organizationId));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الرسائل' : 'Messages'}
        subtitle={ar ? 'محادثات المرضى المرتبطة بملفاتهم في مواقع عملك.' : "Patient conversations linked to their files at your practice locations."}
      />

      {conversations.length ? (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <Panel className="h-fit">
            <div className="space-y-1.5">
              {conversations.map((conversation) => {
                const active = conversation.id === selected?.id;
                const last = conversation.messages[conversation.messages.length - 1];
                const unread = conversation.messages.filter((message) => message.senderId !== user.id && !message.readAt).length;
                return (
                  <Link
                    key={conversation.id}
                    href={`/doctor/messages?c=${conversation.id}`}
                    className={`block rounded-xl border p-3 transition ${active ? 'border-blue-300 bg-blue-50/60' : 'border-slate-100 hover:border-blue-200'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold text-navy-900"><UserRound className="h-3.5 w-3.5 text-blue-500" />{conversation.organizationPatient.patientProfile.user.name}</p>
                      {unread ? <span className="grid h-4 min-w-4 place-items-center rounded-full bg-blue-600 px-1 text-[8px] font-bold text-white">{unread}</span> : null}
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-[8px] text-slate-400"><Building2 className="h-3 w-3" />{conversation.organization.name}{!practiceIds.has(conversation.organizationId) ? (ar ? ' · مؤسسة أخرى' : ' · other organization') : ''}</p>
                    <p className="mt-1 line-clamp-1 text-[9px] text-slate-500">{conversation.subject || (ar ? 'محادثة' : 'Conversation')}</p>
                    {last ? <p className="mt-0.5 line-clamp-1 text-[9px] text-slate-400">{last.body}</p> : null}
                  </Link>
                );
              })}
            </div>
          </Panel>

          {selected ? (
            <Panel title={`${selected.organizationPatient.patientProfile.user.name} · ${selected.subject || (ar ? 'محادثة' : 'Conversation')}`}>
              <p className="mb-2 flex flex-wrap items-center gap-1.5 text-[9px] text-slate-400">
                <Building2 className="h-3 w-3" />{selected.organization.name} · {selected.organizationPatient.fileNumber}
                {selected.isInternal ? <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[8px] font-bold text-navy-700 ring-1 ring-navy-100">{ar ? 'مناقشة داخلية للفريق' : 'Internal team discussion'}</span> : null}
              </p>
              <MessageThread
                conversationId={selected.id}
                locale={locale}
                currentUserId={user.id}
                canAnalyze
                initialMessages={selected.messages.map((message) => ({
                  id: message.id,
                  senderId: message.senderId,
                  senderName: message.sender.name,
                  body: message.body,
                  readAt: message.readAt?.toISOString() ?? null,
                  createdAt: message.createdAt.toISOString(),
                  files: message.files,
                }))}
              />
            </Panel>
          ) : null}
        </div>
      ) : (
        <Panel>
          <EmptyState icon={<MessagesSquare className="h-5 w-5" />} title={ar ? 'لا محادثات' : 'No conversations'} body={ar ? 'ستظهر هنا محادثات المرضى عندما يبدؤون التواصل.' : 'Patient conversations appear here when they start one.'} />
        </Panel>
      )}
    </div>
  );
}
