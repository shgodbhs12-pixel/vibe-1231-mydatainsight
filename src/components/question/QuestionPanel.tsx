import { useMemo, useState } from "react";
import { requestAnswer } from "../../lib/askClient";
import { buildQuestionFacts } from "../../lib/questionFacts";
import { requestSuggestedQuestions } from "../../lib/suggestClient";
import { useData } from "../../state/DataContext";
import { GptConsentBox } from "../gpt/GptConsentBox";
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

export function QuestionPanel() {
  const { state, dispatch } = useData();
  const [question, setQuestion] = useState("");

  const facts = useMemo(
    () => buildQuestionFacts(state.rows, state.selectedColumns, state.columnTypes),
    [state.rows, state.selectedColumns, state.columnTypes],
  );

  async function loadSuggestions() {
    if (state.suggestLoading) return;
    if (!state.gptConsent) {
      dispatch({
        type: "SUGGEST_FAILURE",
        message: "외부 AI로 선택한 데이터가 전송됩니다. 동의한 뒤 다시 눌러 주세요.",
      });
      return;
    }
    dispatch({ type: "SUGGEST_START" });
    try {
      const questions = await requestSuggestedQuestions(facts);
      dispatch({ type: "SUGGEST_SUCCESS", questions });
    } catch (error) {
      const message = error instanceof Error ? error.message : "추천 질문을 만들지 못했습니다.";
      dispatch({ type: "SUGGEST_FAILURE", message });
    }
  }

  async function ask(nextQuestion = question) {
    const trimmed = nextQuestion.trim();
    if (state.questionLoading) return;
    if (!trimmed) {
      dispatch({ type: "QUESTION_FAILURE", message: "질문을 입력해 주세요." });
      return;
    }
    if (!state.gptConsent) {
      dispatch({
        type: "QUESTION_FAILURE",
        message: "외부 AI로 선택한 데이터가 전송됩니다. 동의한 뒤 다시 질문해 주세요.",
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

      <GptConsentBox
        title="GPT 추천 질문"
        helper="동의 후 GPT 분석을 누르면 이 데이터에 맞는 추천 질문 6개를 먼저 보여 줍니다."
        loading={state.suggestLoading}
        loadingText="GPT가 이 데이터에 맞는 추천 질문을 만들고 있습니다. 버튼을 다시 누르지 마세요."
        error={state.suggestError}
        onAnalyze={() => void loadSuggestions()}
      />

      {state.suggestedQuestions.length > 0 && (
        <div className={styles.suggestBox}>
          <strong>GPT 추천 질문</strong>
          <div className={styles.examples}>
            {state.suggestedQuestions.map((example) => (
              <button
                key={example}
                type="button"
                className={styles.example}
                disabled={state.questionLoading}
                onClick={() => {
                  setQuestion(example);
                  void ask(example);
                }}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}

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
          disabled={state.questionLoading}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button
          type="submit"
          className={styles.askButton}
          disabled={state.questionLoading}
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
