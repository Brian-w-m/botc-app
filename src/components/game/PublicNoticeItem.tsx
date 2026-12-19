import { formatPublicNotice } from "@/components/public-notice";

export default function PublicNoticeItem({ notice }: { notice: string }) {
  const { action, detail } = formatPublicNotice(notice);
  return (
    <li className="event-row">
      {action && <span className="event-action">{action}</span>}
      {detail && <span className="event-detail">{detail}</span>}
    </li>
  );
}
