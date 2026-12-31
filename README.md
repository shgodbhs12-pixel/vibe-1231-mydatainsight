# MyDataInsight

CSV 파일을 올리면 표, 요약 통계, 차트를 보여 주고, 동의한 경우에만 GPT가 해석과 질문에 답하는 웹앱입니다. 숫자는 브라우저에서 계산하고, GPT는 그 결과를 설명합니다.

이 저장소는 코드 업로드용입니다. OpenAI API를 쓰므로 실제 서비스 배포는 하지 않았습니다. 로컬에서 실행해 주세요.

## 웹앱 준비

1. Node.js를 설치합니다.
2. 이 폴더에서 패키지를 설치합니다.

```bash
npm install
```

3. `.env.example`을 복사해 `.env`를 만들고, 서버용 값을 넣습니다. `VITE_` 접두사는 붙이지 마세요.

```env
OPENAI_API_KEY=여기에_키
OPENAI_MODEL=gpt-4o-mini
```

4. 개발 서버를 실행합니다.

```bash
npm run dev
```

브라우저에서 안내된 주소로 접속한 뒤 CSV를 올립니다. 예제 파일은 `data-churn-s100.csv`, `sample_sales.csv`입니다.

## 웹앱 사용 순서

1. **업로드**: CSV 1개, 최대 10MB, 50,000행. UTF-8과 EUC-KR(CP949)을 지원합니다.
2. **테이블**: 검색, 정렬, 열 선택 후 **분석 시작**
3. **요약**: 결측, 고유값, 기술통계, 열 유형 변경
4. **차트**: 막대, 선, 원, 산점도
5. **질문**: 분석이 시작된 뒤 데이터에 대해 물을 수 있습니다.

GPT 분석과 질문은 동의 후에만 호출됩니다. 키가 없거나 GPT가 실패해도 표, 통계, 차트는 그대로 동작합니다.

## 명령

```bash
npm run dev
npm run build
npm test
```

## 노트북

같은 폴더의 `csv_data_analysis.ipynb`는 파이썬으로 CSV를 탐색하는 노트북입니다.

```bash
pip install -r requirements.txt
```

1. `csv_data_analysis.ipynb`를 엽니다.
2. 셀을 위에서부터 순서대로 실행합니다.
3. 기본값은 예제 파일 `data-churn-s100.csv`입니다.
4. 내 파일을 쓰려면 **CSV 업로드** 버튼을 누르거나 `CSV_PATH`에 경로를 넣습니다.

## 파일 안내

| 파일 | 설명 |
|---|---|
| `src/` | 웹앱 화면과 계산 코드 |
| `api/` | GPT 분석·질문 서버 API |
| `.env.example` | 환경 변수 예시. 실제 키는 `.env`에만 넣습니다 |
| `csv_data_analysis.ipynb` | 분석 노트북 |
| `data-churn-s100.csv` | 고객 이탈 예제 데이터 (100행) |
| `sample_sales.csv` | 한글 매출 예제 데이터 |
| `mydatainsight_plan.md` | 원래 앱 기획서 |

## 참고

- `.env`는 저장소에 올리지 않습니다.
- 이메일, 전화번호, 이름처럼 민감한 열은 GPT로 보내지 않도록 처리합니다.
- 고객 이탈(`Churn`) 열이 있으면 노트북에서 참고 Colab과 같은 이탈 분석을 합니다.
- 한글 CSV는 UTF-8, EUC-KR(CP949)을 지원합니다.
