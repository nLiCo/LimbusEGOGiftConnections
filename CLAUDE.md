@AGENTS.md

## Claude Code 전용

- 커밋과 푸시는 사람이 요청할 때만 한다.
- `data/raw/`와 `src/data/*.json`은 크다. 통째로 읽지 말고 `jq`·`grep`으로 필요한 항목만 본다.
- 기프트의 티어·키워드·출처를 답하거나 퍼즐에 쓸 때, 학습된 기억이 아니라 `src/data/gifts.json`에서 확인한 값만 쓴다. 확인 못 한 값은 "미확인"으로 적는다.
