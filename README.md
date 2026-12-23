# 새벽정밀 고객관리·거래 표 (기준 프로그램)

AX 풀스택 프로그래머 양성과정에서 만드는 업무 시스템의 **기준 프로그램**입니다. 수업 중 막힌 단계에서 이 코드를 받아 이어 가세요.
가상 제조업 고객사 "새벽정밀"의 고객관리와 거래 표입니다. 시연·제안용 시범 제품입니다.

## 들어 있는 것
- `web/` — 화면(React, JavaScript): 사이드바, 구글 로그인·동의, 고객 목록, 거래 표, 챙길 일 알림, 설정, AI 연락 문장 버튼, 홈 화면 앱(PWA)
- `functions/` — 서버 함수(Firebase Functions): 사용자 만들기, 동의 저장, 역할 바꾸기, AI 도우미
- `firestore.rules` — 보안 규칙: 금액·연락처는 사장만 읽음, 직원은 지우기 불가
- `firebase.json` — 호스팅(`web/dist`)·함수·규칙 설정

## 쓰기 전에 알아 둘 것
- 키·비밀번호는 이 저장소에 없습니다. **Claude API 키는 터미널에서 직접 입력**합니다: `firebase functions:secrets:set ANTHROPIC_API_KEY`
- 내 Firebase 프로젝트가 필요합니다(`firebase use --add`로 연결). 이 저장소에는 프로젝트 번호가 들어 있지 않습니다.
- Firebase 웹 설정값은 `web/env.sample`을 복사해 `web/.env.local`에 넣습니다.
- 처음 로그인한 사람은 모두 "직원"입니다. 사장 1명은 Firebase 콘솔의 Firestore `users` 문서에서 `role`을 `owner`로 직접 바꿉니다.
- 가상 자료만 쓰세요. 실제 개인정보·계좌번호·주민번호는 넣지 않습니다.
- 동의 문구는 연습용 예시입니다. 실제로 쓰려면 법적 검토가 필요합니다.

## 실행 순서
1. `cd web && npm install && npm run build`
2. `cd ../functions && npm install`
3. 규칙·호스팅: `firebase deploy --only firestore:rules,hosting`
4. (API 키를 넣은 뒤) 함수: `firebase deploy --only functions`
