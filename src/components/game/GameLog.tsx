import PublicNoticeItem from "@/components/game/PublicNoticeItem";
import { splitPublicNotices } from "@/lib/games/public-notice";

type Props = {
  notices: string[];
  dayNumber: number;
};

export default function GameLog({ notices, dayNumber }: Props) {
  const { night, day } = splitPublicNotices(notices);
  const groups = [
    { title: `Day ${dayNumber}`, entries: day },
    { title: `Night ${dayNumber}`, entries: night },
  ].filter(({ entries }) => entries.length > 0);

  return (
    <>
      {groups.map(({ title, entries }) => (
        <div key={title}>
          <h3 className="log-heading">{title}</h3>
          <ul className="log" aria-label={`${title}, newest first`}>
            {[...entries].reverse().map((notice, index) => (
              <PublicNoticeItem key={index + "-" + notice} notice={notice} />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
