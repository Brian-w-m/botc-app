import {
  PageShell,
  PageHeader,
  PageContent,
  PageTitle,
  HeaderRow,
} from "@/components/layout/PageLayout";
import { classNames } from "@/components/ui/classNames";
import { ButtonLink } from "@/components/ui/Button";
import ScriptMenu from "@/components/script/ScriptMenu";
import SavedSeatPicker from "@/components/SavedSeatPicker";
import flow from "@/components/layout/Flow.module.css";
import text from "@/components/ui/Typography.module.css";
import styles from "./Home.module.css";

const steps = [
  "The host starts a table and shares the invite link or code.",
  "Everyone joins on their own phone and secretly checks their role.",
  "At night, check your phone to see if you have something to do.",
  "During the day, talk it over, then nominate and vote on who to execute.",
  "Repeat until one team wins.",
];

export default function Home() {
  return (
    <PageShell>
      <PageHeader>
        <HeaderRow>
          <PageTitle>Blood on the Clocktower</PageTitle>
          <ScriptMenu />
        </HeaderRow>
      </PageHeader>

      <PageContent narrow>
        <div className={flow.stack}>
          <SavedSeatPicker />
          <ButtonLink href="/join" fullWidth>
            Join a game
          </ButtonLink>
          <ButtonLink href="/create" variant="secondary" fullWidth>
            Start a new table
          </ButtonLink>
        </div>
        <section className={flow.section}>
          <h2 className={text.heading}>How to play</h2>
          <div className={styles.goals}>
            <p>
              <strong className={styles.good}>Good players</strong> use their
              abilities, information, and discussion to find the Demon. Good
              wins when the Demon dies.
            </p>
            <p>
              <strong className={styles.evil}>Evil players</strong> work to keep
              the Demon safe. Evil usually wins when only two players are alive,
              including the Demon.
            </p>
          </div>
          <ol className={styles.steps}>
            {steps.map((step) => (
              <li key={step}>
                <span className={styles["step-text"]}>{step}</span>
              </li>
            ))}
          </ol>
          <p>
            Dead players can keep talking and get one final vote, but can’t
            nominate.
          </p>
          <p className={classNames(text.caption, styles["rules-note"])}>
            For the full rules, see the{" "}
            <a
              className={styles["rules-link"]}
              href="https://wiki.bloodontheclocktower.com/Rules_Explanation"
              target="_blank"
              rel="noreferrer"
            >
              Blood on the Clocktower wiki
            </a>
            .
          </p>
        </section>
        <footer className={text.footer}>
          This is an unofficial hobby project. It is not affiliated with or
          endorsed by The Pandemonium Institute.
        </footer>
      </PageContent>
    </PageShell>
  );
}
