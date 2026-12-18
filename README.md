# DBproject: 미니 채팅 DB (chat_db)

학교 DB 최종 프로젝트. 사용자·채널·채널 멤버·메시지 4개 테이블로 만든 미니 채팅 DB입니다.

- **웹 데모:** https://anwlroxmfl.github.io/DBproject/
  브라우저 안에서 SQLite(sql.js)로 실제 동작해요. 데이터는 그 브라우저에만 저장돼요.
- **MySQL 스크립트:** [`chat_db.sql`](chat_db.sql)
  처음부터 끝까지 한 번에 실행할 수 있어요 (MySQL 8.0).
- **보고서:** [`보고서.md`](보고서.md)

## 폴더 구조

```
chat_db.sql        MySQL 스크립트 (테이블·샘플 데이터·JOIN·뷰·프로시저·최적화 실험)
보고서.md           프로젝트 보고서
docs/              GitHub Pages 웹 데모
  index.html       화면
  style.css        디자인
  schema.js        SQLite용 테이블·뷰·인덱스
  app.js           채팅 · SQL 콘솔 · 설명 탭
  lab.js           최적화 실험 탭
  vendor/          sql.js 1.17.0 (MIT 라이선스)
```

## 웹 데모 켜는 법 (GitHub Pages)

1. 저장소 **Settings → Pages**로 들어가요.
2. **Source**는 `Deploy from a branch`, **Branch**는 `main`, 폴더는 `/docs`를 고르고 **Save**를 눌러요.
3. 1~2분 뒤 https://anwlroxmfl.github.io/DBproject/ 에서 열려요.

내 컴퓨터에서 먼저 열어 보려면 `docs` 폴더에서 간단한 웹 서버를 띄우면 돼요.
`index.html`을 더블클릭해서 열면 보안 정책 때문에 DB 엔진(.wasm)을 불러오지 못해요.

```bash
cd docs
python -m http.server 8000
```

그다음 브라우저에서 http://localhost:8000 을 열면 돼요.
