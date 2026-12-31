import { useMemo, useState } from "react";
import { requestAnswer } from "../../lib/askClient";
import { buildQuestionFacts } from "../../lib/questionFacts";
import { useData } from "../../state/DataContext";
import styles from "./QuestionPanel.module.css";

function visibleRankings(question: string, rankings: ReturnType<typeof buildQuestionFacts>["rankings"]) {
  const text = question.toLowerCase();
  const matched = rankings.filter(
    (ranking) =>
      text.includes(ranking.target.toLowerCase()) ||
      (ranking.target.toLowerCase() === "churn" && /이탈|churn/.test(text)),
  );
  return matched.length > 0 ? matched : rankings.slice(0, 1);
}

const EXAMPLES = [
  "가장 눈에 띄는 패턴은 무엇인가요?",
  "어느 그룹의 수치가 가장 높나요?",
  "결측이 많은 열은 무엇인가요?",
];

export function QuestionPanel() {
  const { state, dispatch } = useData();
  const [question, setQuestion] = useState("");
  const [consent, setConsent] = useState(false);

  const facts = useMemo(
    () => buildQuestionFacts(state.rows, state.selectedColumns, state.columnTypes),
    [state.rows, state.selectedColumns, state.columnTypes],
  );

  async function ask(nextQuestion = question) {
    const trimmed = nextQuestion.trim();
    if (!state.gptEnabled || state.questionLoading) return;
    if (!trimmed) {
      dispatch({ type: "QUESTION_FAILURE", message: "질문을 입력해 주세요." });
      return;
    }
    if (!consent) {
      dispatch({
        type: "QUESTION_FAILURE",
        message: "외부 AI로 요약 집계가 전송됩니다. 동의한 뒤 다시 눌러 주세요.",
      });
      return;
    }

    dispatch({ type: "QUESTION_START" });
    try {
      const result = await requestAnswer(trimmed, facts);
      dispatch({
        type: "QUESTION_SUCCESS",
        question: trimmed,
        answer: result.answer,
        evidence: result.evidence,
      });
      setQuestion("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "질문에 답하지 못했습니다.";
      dispatch({ type: "QUESTION_FAILURE", message });
    }
  }

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div>
          <h2>데이터 질문하기</h2>
          <p>데이터에 대해 궁금한 것을 물어보세요. 숫자는 브라우저가 계산하고, GPT는 그 결과만 설명합니다.</p>
        </div>
      </div>

      {!state.gptEnabled && <p>GPT 분석이 꺼져 있습니다. 표, 통계, 차트는 그대로 사용할 수 있습니다.</p>}

      {state.gptEnabled && (
        <label className={styles.consent}>
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          외부 AI로 질문과 요약 집계가 전송됨에 동의합니다.
        </label>
      )}

      <div className={styles.examples}>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className={styles.example}
            disabled={!state.gptEnabled || state.questionLoading}
            onClick={() => {
              setQuestion(example);
              void ask(example);
            }}
          >
            {example}
          </button>
        ))}
      </div>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void ask();
        }}
      >
        <label className={styles.srOnly} htmlFor="data-question">
          데이터 질문
        </label>
        <textarea
          id="data-question"
          className={styles.input}
          value={question}
          maxLength={400}
          rows={3}
          placeholder="예: 어느 지역 매출이 가장 높아?"
          disabled={!state.gptEnabled || state.questionLoading}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button
          type="submit"
          className={styles.askButton}
          disabled={!state.gptEnabled || state.questionLoading}
        >
          {state.questionLoading ? "답변 중..." : "질문하기"}
        </button>
      </form>

      {state.questionError && (
        <p className={styles.error} role="alert">
          {state.questionError}
        </p>
      )}

      <div className={styles.history}>
        {state.questionHistory.length === 0 && !state.questionLoading && (
          <p className={styles.empty}>질문을 보내면 계산된 숫자를 바탕으로 답이 여기에 표시됩니다.</p>
        )}
        {state.questionHistory.map((item, index) => (
          <article key={`${item.question}-${index}`} className={styles.card}>
            <p className={styles.question}>{item.question}</p>
            <p>{item.answer}</p>
            {item.evidence.length > 0 && (
              <ul>
                {item.evidence.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
            {visibleRankings(item.question, facts.rankings).map((ranking) => (
              <div key={ranking.target} className={styles.rank}>
                <strong>{ranking.target} 관련 계산 순위</strong>
                <ol>
                  {ranking.items.slice(0, 3).map((rank) => (
                    <li key={rank.column}>
                      {rank.column}: {rank.summary}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}
