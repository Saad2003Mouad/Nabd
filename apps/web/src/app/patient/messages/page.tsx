import Link from 'next/link';
import { Building2, MessagesSquare } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { MessageThread } from '@/components/portal/message-thread';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

export default async function PatientMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user } = await requirePatient('/patient/messages');
  const params = await searchParams;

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

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الرسائل' : 'Messages'}
        subtitle={ar ? 'محادثات آمنة مع العيادة أو الطبيب، مرتبطة بملفك.' : 'Secure conversations with your clinic or doctor, linked to your file.'}
      />

      {conversations.length ? (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Panel className="h-fit">
            <div className="space-y-1.5">
              {conversations.map((conversation) => {
                const active = conversation.id === selected?.id;
                const last = conversation.messages[conversation.messages.length - 1];
                return (
                  <Link
                    key={conversation.id}
                    href={`/patient/messages?c=${conversation.id}`}
                    className={`block rounded-xl border p-3 transition ${active ? 'border-blue-300 bg-blue-50/60' : 'border-slate-100 hover:border-blue-200'}`}
                  >
                    <p className="flex items-center gap-1.5 text-[10px] font-bold text-navy-900"><Building2 className="h-3.5 w-3.5 text-blue-500" />{conversation.organization.name}</p>
                    <p className="mt-1 line-clamp-1 text-[9px] text-slate-400">{conversation.subject || (ar ? 'محادثة' : 'Conversation')}</p>
                    {last ? <p className="mt-0.5 line-clamp-1 text-[9px] text-slate-500">{last.body}</p> : null}
                  </Link>
                );
              })}
            </div>
          </Panel>

          {selected ? (
            <Panel title={`${selected.organization.name} · ${selected.subject || (ar ? 'محادثة' : 'Conversation')}`}>
              <MessageThread
                conversationId={selected.id}
                locale={locale}
                currentUserId={user.id}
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
          <EmptyState
            icon={<MessagesSquare className="h-5 w-5" />}
            title={ar ? 'لا توجد محادثات' : 'No conversations'}
            body={ar ? 'ستظهر المحادثات هنا عندما تبدأ العيادة أو الطبيب التواصل معك، أو ابدأ أنت من صفحة مواعيدك.' : 'Conversations appear here when your clinic or doctor starts one, or start your own from your appointments page.'}
            action={<Link href="/patient/appointments" className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white"><MessagesSquare className="h-3.5 w-3.5" />{ar ? 'ابدأ من مواعيدي' : 'Start from my appointments'}</Link>}
          />
        </Panel>
      )}
    </div>
  );
}
