import Script from "next/script";

const pageMarkup = `
    <div class="app-shell">
      <header class="topbar">
        <a class="brand" href="#" aria-label="하루하루 홈">
          <span class="brand-mark"><span></span><span></span><span></span></span>
          <span>haru<span class="brand-dot">.</span></span>
        </a>
        <div class="topbar-note"><span class="status-dot"></span> 오늘도 차근차근</div>
      </header>

      <main>
        <div class="view-tabs" role="tablist" aria-label="기록 보기">
          <button class="view-tab is-active" id="tab-today" type="button" role="tab" aria-selected="true" aria-controls="main-view">오늘 할 일</button>
          <button class="view-tab" id="tab-calendar" type="button" role="tab" aria-selected="false" aria-controls="calendar-view">달력</button>
        </div>
        <div class="layout" id="app-view" data-active="today">
        <section class="main-column" id="main-view" role="tabpanel" aria-labelledby="tab-today" aria-label="오늘의 할 일">
          <div class="welcome-row">
            <div>
              <p class="eyebrow" id="today-eyebrow">YOUR DAILY SPACE</p>
              <h1>작은 루틴이<br /><span>좋은 하루</span>를 만들어요.</h1>
            </div>
            <div class="sun-art" aria-hidden="true"><span class="sun-core"></span><span class="sun-ray ray-one"></span><span class="sun-ray ray-two"></span><span class="sun-ray ray-three"></span></div>
          </div>

          <div class="date-toolbar">
            <div class="selected-date">
              <button class="icon-button" id="prev-day" aria-label="이전 날짜">‹</button>
              <div><strong id="date-title"></strong><span id="date-subtitle"></span></div>
              <button class="icon-button" id="next-day" aria-label="다음 날짜">›</button>
            </div>
            <button class="today-button" id="go-today">오늘로</button>
          </div>

          <section class="progress-card" aria-label="오늘의 진행 상황">
            <div class="progress-copy"><span id="progress-label">오늘의 체크</span><strong id="progress-count">0 / 0</strong></div>
            <div class="progress-track"><div class="progress-fill" id="progress-fill"></div></div>
            <p id="progress-message">가벼운 마음으로 하나씩 시작해봐요.</p>
          </section>

          <section class="task-section">
            <div class="section-heading">
              <div><span class="section-kicker">MY CHECKLIST</span><h2>오늘 할 일 <span id="task-total">0</span></h2></div>
              <button class="text-button" id="clear-completed" hidden>완료 항목 정리</button>
            </div>
            <form class="add-task-form" id="task-form">
              <span class="plus-icon" aria-hidden="true">+</span>
              <input id="task-input" type="text" maxlength="100" placeholder="새로운 할 일을 적어보세요" autocomplete="off" aria-label="새 할 일" />
              <button type="submit">추가</button>
            </form>
            <div class="task-list" id="task-list"></div>
            <div class="empty-state" id="empty-state" hidden>
              <span class="empty-sparkle">✳</span>
              <strong>아직 등록된 할 일이 없어요</strong>
              <span>오늘 하고 싶은 작은 일부터 적어보세요.</span>
            </div>
          </section>
          <section class="side-card routine-card">
            <div class="side-heading"><div><span class="section-kicker">REPEAT YOUR GOOD</span><h2>반복 루틴 <span id="routine-total">0</span></h2></div><span class="routine-flower">✿</span></div>
            <p class="side-description">요일을 정해두면 해당 날짜에 할 일이 자동으로 담겨요.</p>
            <form id="routine-form" class="routine-form">
              <label class="visually-hidden" for="routine-input">새 반복 루틴</label>
              <input id="routine-input" type="text" maxlength="80" placeholder="예: 아침 스트레칭" autocomplete="off" />
              <div class="weekday-picker" id="weekday-picker" aria-label="반복 요일 선택"></div>
              <button class="routine-submit" type="submit"><span>+</span> 루틴 추가</button>
            </form>
            <div class="routine-list" id="routine-list"></div>
            <div class="routine-empty" id="routine-empty">아직 루틴이 없어요.<br />매일의 작은 습관을 등록해보세요.</div>
          </section>
          <footer class="page-footer"><span>완벽하게 하는 것보다, 꾸준히 이어가는 것.</span><span>haru. <i>·</i> 하루의 기록</span></footer>
        </section>

        <aside class="side-column" id="calendar-view" role="tabpanel" aria-labelledby="tab-calendar" aria-label="날짜별 기록" hidden>
          <section class="side-card calendar-card">
            <div class="side-heading"><div><span class="section-kicker">YOUR CALENDAR</span><h2>날짜 기록</h2></div><div class="month-controls"><button class="icon-button small" id="prev-month" aria-label="이전 달">‹</button><button class="icon-button small" id="next-month" aria-label="다음 달">›</button></div></div>
            <div class="month-label" id="month-label"></div>
            <div class="calendar-grid" id="calendar-grid" role="grid" aria-label="날짜 선택 달력"></div>
            <div class="calendar-legend"><span><i class="legend-today"></i>오늘</span><span><i class="legend-done"></i>기록 있음</span></div>
            <button class="open-date-button" id="open-selected-date" type="button">선택한 날짜의 할 일 보기</button>
          </section>
          <div class="local-note"><span class="lock-icon">◈</span><span>이 브라우저에 기록을 저장해요.</span></div>
        </aside>
        </div>
      </main>
    </div>

    <dialog class="move-dialog" id="move-dialog" aria-labelledby="move-title">
      <form method="dialog" class="dialog-close-form"><button class="icon-button" aria-label="닫기">×</button></form>
      <span class="section-kicker">MOVE TASK</span>
      <h2 id="move-title">다른 날짜로 옮기기</h2>
      <p>원래 날짜에는 미완료 기록이 남아요.</p>
      <label for="move-date">옮길 날짜</label>
      <input id="move-date" type="date" />
      <div class="dialog-actions"><button class="cancel-button" type="button" id="cancel-move">취소</button><button class="confirm-button" type="button" id="confirm-move">옮기기</button></div>
    </dialog>
    <dialog class="move-dialog" id="edit-dialog" aria-labelledby="edit-title">
      <button class="icon-button edit-close" type="button" id="close-edit" aria-label="닫기">×</button>
      <span class="section-kicker" id="edit-kicker">EDIT ITEM</span>
      <h2 id="edit-title">내용 수정</h2>
      <label for="edit-input">이름</label>
      <input id="edit-input" type="text" maxlength="100" />
      <div class="edit-weekdays" id="edit-weekdays-wrap" hidden>
        <span>반복 요일</span>
        <div class="weekday-picker" id="edit-weekday-picker"></div>
      </div>
      <div class="dialog-actions"><button class="cancel-button" type="button" id="cancel-edit">취소</button><button class="confirm-button" type="button" id="confirm-edit">저장</button></div>
    </dialog>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
  `;

export default function Home() {
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: pageMarkup }} />
      <Script src="/app.js" strategy="afterInteractive" />
    </>
  );
}
