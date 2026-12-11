# 黑暗地牢騎士：開發交接

新對話開工前先讀這份。數值與機制的完整設計在 `DESIGN.md`。

## 專案是什麼
- 黑暗恐怖風格的回合制 roguelike：鎧甲騎士在鎮上接委託、找鐵匠買裝備，然後出征三個區域的地牢。
- 戰鬥時可以選部位砍；手腳會被斬斷。
- 純靜態 HTML + JS，沒有建置步驟、沒有套件：直接用瀏覽器開 `index.html` 就能玩。
- 介面文字、敘事、程式註解、commit 訊息都用**繁體中文**；回覆使用者也用繁體中文。

## 檔案
| 檔案 | 內容 |
|---|---|
| `index.html` | 版面與全部 CSS |
| `js/sfx.js` | 音效（WebAudio 合成，沒有音檔） |
| `js/data.js` | 數值：屬性、`WEAPONS`、`ARMOR`／`SHIELDS`／`ERAS`（考究護甲）、`MONSTERS`、`TALENTS`、`ORIGINS`、開場與結局文字 |
| `js/engine.js` | 戰鬥引擎 `Combat`：部位傷害、斷肢、出血、暈眩、理智、擒拿、刀劍相抵、首領第二階段（`enrage`）。不碰畫面，可在 node 裡跑 |
| `js/run.js` | 一趟出征與城鎮：`REGIONS`（雜兵表、首領、首領池 `alts`）、地圖、詞綴、遺物、事件、商人、鐵匠庫存、委託、存檔遷移 |
| `js/pixel.js` | 像素繪製器 `PIX`：用形狀描述部位，逐格打光、抖色、描邊後輸出 PNG。騎士分層穿裝、所有武器（`WSPEC`）、所有怪物（`SPRITES`） |
| `js/art.js` | 把部位組成角色（`MON`、`knightPx`），以及場景背景、傷口、斷肢、圖示（`itemIcon`） |
| `js/ui.js` | 畫面與操作：城鎮、鐵匠、地圖、戰鬥動畫（`swing`、擒拿 `holdPose`、雙手持握 `linkHands`） |
| `tools/balance-sim.js` | 單場戰鬥平衡模擬 |
| `tools/run-sim.js` | 整趟出征模擬（見下方） |
| `tools/smoke.js` | 瀏覽器冒煙測試 |
| `ref/armor/` | 使用者提供的盔甲參考圖。**有版權：留在 repo，但不可以發布到 artifact** |

- 腳本載入順序：`sfx → data → engine → run → pixel → art → ui`，全部是全域變數。
- `engine.js` 和 `run.js` 結尾有 `module.exports`，模擬工具會用 `eval` 讀進來。

## 存檔
- localStorage 的鍵：`knight.town.v1`（城鎮與騎士）、`knight.run.v1`（進行中的出征）、`knight.build.v1`（建角）。
- 改了裝備或物品的 id，要在 `run.js` 的 `migrateEq`／`migrateBag`（`GEAR_MIGRATE`）補上舊 id 的對應，舊存檔才不會壞。

## 怎麼加東西
- **武器**：
  - 在 `data.js` 的 `WEAPONS` 加一筆。
    - 劍：`blade` 是 `bal`／`str`／`agi`。
    - 長柄類：`fam` 是 `axe`／`blunt`／`pole`。
    - `grade` 1–4（粗製、普通、精良、名匠），特殊效果放在 `sp`（reach、limb、head、holy、stun、unblock、bleed）。
    - 刺擊類長柄加 `thrust: true`，戰鬥動畫會改成突刺。
  - 在 `pixel.js` 用 `sword()`、`SWORDS`、`AXES`、`MACES`、`POLE_HEAD` 組圖。
  - 鐵匠會自動上架，價格由等級決定。
- **護甲**：
  - 在 `ARMOR[部位]` 加一筆（部位：head、under、torso、coat、arms、legs）。
  - 外觀在 `pixel.js` 的 `headSpec`、`torsoSpec`、`armSpec`、`legSpec`。
  - 要求考據：年代、英文名、歷史說明。
- **怪物**：
  - `data.js` 的 `MONSTERS`：屬性、部位、招式。
    - 招式的 `fx` 可以有：`sanity`、`sta`、`hook`。
    - 武器的 `sp` 可以有：`bleed`、`stun`、`limb`。
  - `pixel.js` 的「新怪物」區段：畫各部位，並加進 `SPRITES`。
  - `art.js` 的 `MON`：設定關節 `pivot`、斷肢落點 `lay`、咬的位置 `bite`、武器。
    - 四腳動物加 `flip`（身高），死時翻肚。
    - 在 `scene()` 的 `ms` 設定場景縮放。
  - `run.js`：把怪物放進 `REGIONS[區].foes`。
  - `ui.js`：加進 `OPEN_FOES`。
- **首領**：
  - 做法同怪物，再加上 `boss: true`（不隨深度加屬性）。
  - 第二階段用 `rage: { at, attrs, hide, say, san, why }`。
  - 放進 `REGIONS[區].alts`，`say` 是開場白。
  - 第一次去該區一定是主線首領 `boss`；討伐後再去才從池裡隨機。

## 像素美術慣例
- `PX = 3`，座標用角色自己的座標，地面是 y = 0，角色面朝 +x，怪物在場景裡會左右翻轉。
- 形狀只有 `capsule`、`ellipse`、`poly` 三種。
- 每層有 `ramp`（由暗到亮的色階），可以加 `bias`、`pattern`；`detail` 裡用 `d.set`、`d.force`、`d.line` 點像素。
- 太細的形狀（寬度不到約兩格）只剩黑色描邊，要加粗。
- 武器的 `.tip`／`.hilt` 標記決定刀光和命中點；新武器要有 `tip`。

## 測試（改完一定要跑）
```bash
node --check js/*.js
```
- 瀏覽器冒煙測試：畫出所有怪物，再跟每隻怪物各打一場。可以只指定幾隻：`node tools/smoke.js rat,abbess`。
  ```bash
  node tools/smoke.js
  ```
- 平衡模擬：
  ```bash
  node tools/balance-sim.js
  ```
  - 整趟出征模擬（`node tools/run-sim.js crypt`）：一級騎士跑完一整趟。三個區域是 `crypt`、`abattoir`、`abbey`。
  - 每把劍配適合的屬性：`node tools/run-sim.js crypt swords`。
  - 斧、錘、長柄：`node tools/run-sim.js crypt hafted [axe|blunt|pole]`。
  - 只打首領、比較同區每隻首領：`node tools/run-sim.js abbey bosses`。
- 雲端環境已經裝好 Playwright 與 Chromium，`require('playwright')` 直接可用，不要重裝。

## 目前的平衡基準（改數值後對照）
- 整趟出征通關率（預設長劍／釘頭錘／巨劍）：墓園 76/85/82%、屠宰場 34/37/43%、修道院 12/15/23%。
  - 模擬用的是一級騎士；實際玩家到後面的區域已經升級。
- 首領勝率（滿血、多 6 點屬性）：主線首領 93–99%，新首領與變種 86–98%。
- 武器同類同級的通關率要接近；等級越高越好（例：長柄 71–74 / 85–89 / 86–90 / 95–97%）。

## 發布與版控
- 每次做完：commit 並 push 到這次對話指定的分支，用一般 push。
  - commit 訊息用繁中，不要寫模型名稱。
- 使用者沒有要求就不要開 PR。
- 線上試玩版是 claude.ai artifact，slug 是 `508868ee-6a10-4455-b623-1ad70d5a9854`。
  - 用 `publish_files` 只上傳改過的 `index.html`、`js/*.js`；**不要上傳 `ref/`**。
  - 需要 `base_version`：先用 `get_artifact` 或 `list_files` 查目前版本。
- 使用者的個人資訊（email 等）不可以寫進任何檔案或外部請求。

## 已完成的大項（細節見 DESIGN.md）
- 部位戰鬥、斷肢、理智、擒拿、刀劍相抵、天賦、出身。
- 斷肢後果：人形怪物的主手（`wieldArm`，權重唯一最高的手臂招式）血量 ×`WIELD_HP`；斷主手傷害 ×0.55，雙臂全斷 ×0.25 且常常只能掙扎；斷一腿一定比你慢；雙腿全斷進入**處決**（`execOptions`／`execute`：斬首、劍柄砸爛、碎顱、釘死、放血、逼問、祈禱）。首領的主手不加血量。
- 處決動畫在 `ui.js` 的 `playExec`：斬首頭會飛出去落地（`ART.monPart` 給落點），劍柄／錘子連砸五下，頭變成 `crushed` 狀態（`art.js` 畫一攤血肉）。
- 速度：`speed()` 由先攻算出，快的一方累積節奏（`extraAction`），最多兩倍速，滿了同回合多出手一次。暈眩的一方整回合不能動，被打命中 +20。
- 主角命中有 `PLAYER_ACC`（+12）的基本加成。
- 城鎮、委託、鐵匠專賣。打怪只掉錢幣和經驗值。
- 角色面板是暗黑風格（`charHtml`）：石框裝備欄、6×2 方格背包，點物品（`sel`）在下方看詳細與操作；比身上好的物品綠框。鐵匠每件商品都用 `compare()` 跟身上那件比（武器：傷害、命中、力量不足、要放下盾）。
- 暗黑風格的物品說明：`gradeOf()` 稀有度（武器看 grade、護甲看價格；灰／白／藍／金 `.r1`–`.r4`），`itemTip()` 產生說明框；有 `data-tip` 的格子滑鼠移上去浮出 `#tipbox`。鐵匠改成商人格子（`.vgrid`／`.vcell`），點一下（`smithSel`）在上方看詳細再買。
- 三個區域，主教結局。
- 地牢房間：戰鬥、菁英、事件、陷阱（屬性檢定）、寶箱、神龕、營火、商人、首領。陷阱／寶箱／神龕與區域專屬事件在 `run.js` 的 `EXTRA_EVENTS`（`kind`、`region`），`pickEvent(run, kind)` 依種類與區域挑。
- 戰場地形 `ARENAS`（engine.js）：黑暗、血池、狹窄走廊、殘破聖堂、腐臭瘴氣、血月祭壇。`arenas()` 依 `REGION_ARENAS` 把約三成的戰鬥放上地形（`node.arena`）；`#scene[data-arena]` 有各自的畫面氣氛。
- 頭盔不扣命中。戰鬥畫面在寬螢幕會撐到 98vw，右欄固定寬度。
- 考究的歐洲護甲 1066–1620：分層部位、年代形制加成；鐵匠有裝備圖示。
- 武器：
  - 劍分三條路線、四個等級；斧、錘、長柄也各四級。
  - 雙手武器的左手握柄動作；刺擊類長柄的突刺動作。
- 怪物 17 隻：
  - 雜兵新增墓鼠、骷髏、剝皮獵犬、瘟疫醫生、敲鐘人、石像鬼。
  - 首領池：每區 3 隻，各有第二階段。

## 可以接著做的
- 更多事件與遺物；鐵匠修理或強化。
- 墮落騎士仍是舊的向量圖，可以改成像素版放進修道院。
- 首領專屬的戰利品或成就。
- 第四個區域。
