# 黑暗地牢騎士：開發交接

新對話開工前先讀這份。數值與機制的完整設計在 `DESIGN.md`。

## 專案是什麼
- 黑暗恐怖風格的回合制 roguelike：鎧甲騎士在鎮上接委託、找鐵匠買裝備，然後出征三個區域的地牢。
- 戰鬥時砍的是整隻怪物；爆擊、重擊或牠半血以下時會隨機斬斷手腳。
- **戰鬥畫面是正面視角**（`VIEW = 'front'`）：鏡頭在騎士背後，騎士背影在左下，怪物迎面站在中間偏右。舊的側面畫面還在，`VIEW = 'side'` 可以切回去。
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
| `js/icons.js` | 介面圖示 `ICONS`：16×16 字元像素圖，自動描邊；`ICONS.img(名稱, 'm')` 輸出 `<img>`。戰鬥行動、擒拿與時刻選項、意圖、部位、城鎮分頁、地圖房間、資源都用它 |
| `js/art.js` | 把部位組成角色（`MON`、`knightPx`），以及場景背景、傷口、斷肢、圖示（`itemIcon`） |
| `js/ui.js` | 畫面與操作：城鎮、鐵匠、地圖、戰鬥動畫（`swing`、擒拿 `holdPose`、雙手持握 `linkHands`） |
| `js/front/base.js` | 正面視角：`VIEW` 開關、怪物登記表 `FRONT_MON`、共用色階 `FRONT.R`、花紋 `FRONT.pat`、`vol`／`cut`／`union` |
| `js/front/hall.js` | 正面背景 `FRONT.hall(region)`：往深處收的透視地道（拱肋、石縫、排線），各區域的佈置（墓園壁龕頭骨、屠宰場吊鉤血跡、修道院尖窗燭台、地牢火把）；回傳怪物站的地面高度 `gy` |
| `js/front/knight.js` | 騎士背影 `FRONT.knight(eq)`：每件頭盔（`HEAD`）、身甲（`TORSO`）、外衣（`COAT`）、臂甲、盾牌內側、腿裙都有背面畫法 |
| `js/front/human.js` | 人形骨架 `FRONT.human(cfg)`：給頭、身體、手腳材質就組出正面怪物。預設是戰鬥姿態（屈膝、張腳、壓低、舉武器），`geo: { stance: 'stand' }` 改回直立、`crouch` 調蹲低程度 |
| `js/front/<怪物>.js` | 每隻正面怪物一個檔：所有人形怪物都已有正面圖（鎧甲獸人 `warorc.js` 用 `FRONT.orcBody` 依護甲類別換材質） |
| `front.html`、`js/front.js` | 最早的正面試作頁，已被正式版取代，留作參考 |
| `tools/balance-sim.js` | 單場戰鬥平衡模擬 |
| `tools/run-sim.js` | 整趟出征模擬（見下方） |
| `tools/smoke.js` | 瀏覽器冒煙測試 |
| `tools/front-preview.js` | 正面視角預覽截圖 |
| `tools/knight-gallery.js` | 騎士背影圖鑑：一個欄位的每件護甲排在一起 |
| `ref/armor/` | 使用者提供的盔甲參考圖。**有版權：留在 repo，但不可以發布到 artifact** |

- 腳本載入順序：`sfx → data → engine → run → pixel → icons → front/base → front/hall → front/knight → front/human → front/<怪物> → art → ui`，全部是全域變數。

## 正面視角改版（進行中）
- 第一階段已完成：正面場景 `ART.sceneFront`、正面出手 `ui.js` 的 `frontSwing`、命中流程 `landHit`。擒拿的專屬動作在正面視角先用一般揮砍代替。
- 還沒有正面圖的怪物，先用側面圖（`MON`）翻面頂著。新增正面怪物：在 `js/front/` 加檔、登記到 `FRONT_MON`、在 `index.html` 載入。
- **省 token**：做正面的工作時，不必讀 `pixel.js` 的怪物段落與 `art.js` 的 `MON`（那是側面舊圖），只在需要參考外型時讀該怪物那一段。
- 第二階段（樣板）：正面的圖用細格子，部位 spec 加 `px: 2`（`PIX.render` 支援）；騎士背影用更細的 `px: 1`。食屍鬼已照這個標準重畫；騎士背影改成倒三角、收腰，布料有皺褶（`vol`、`folds`）。
- 預覽工具：`node tools/front-preview.js ghoul 輸出.png '{"armR":"severed"}' zoom`（最後一個參數 `zoom` 放大怪物、`knight` 放大騎士）。畫圖時用它反覆看。
- 第三階段已完成：騎士背影逐件護甲。新增護甲時，除了 `pixel.js`（鐵匠圖示與側面），也要在 `knight.js` 補背面畫法。圖鑑：`node tools/knight-gallery.js head 輸出.png`（欄位 head／torso／arms／coat／shield）。預覽工具可用環境變數 `EQ='{...}'` 指定騎士裝備。
- 第四階段：人形、有血肉的怪物已全部改正面（食屍鬼、殭屍、哥布林、獸人、鎧甲獸人、修道士、屠夫、主教、瘟疫醫生、敲鐘人、縫合巨人、院長）。還沒做：骷髏、骨堆、剝皮獵犬、石像鬼。墓鼠暫時從雜兵表與 `OPEN_FOES` 拿掉（資料保留）。注意 `PIX.blocks` 的寬高單位是 3 像素。
- **圖片部位**（換掉程式畫的怪物）：`FRONT.human` 的 cfg 可以加 `img: G => ({ head: { src, x, y, w, h }, ... })`，有給的部位改用 PNG（角色座標，地面 y = 0），關節、動畫、斷肢照舊；受傷時疊血洞，預設用 CSS 濾鏡壓灰（`filter: false` 關掉）。圖放 `img/<怪物>/`。AI 生的部位圖用 `node tools/img-parts.js 圖.png 輸出資料夾` 去背、切塊、編號。
- **插畫怪物** `FRONT.picture(cfg)`（`js/front/picture.js`）：一張完整的插畫，用多邊形遮罩切出頭、手、腳（`regions`，圖片座標），身體是剩下的；平常疊回去就是原圖、沒有接縫。砍斷時那塊飛出去、原處蓋斷口圖（`stump`）與洞（`hole`）；出手時整張換成 `attack` 圖、只做全身位移；死掉換 `dead` 圖。重疊的地方用 `over` 指定歸誰。油彩、粗黑邊插畫都試過、效果不好已刪。AI 生的像素圖也試過（`FRONT_MON.orcAi`），使用者仍覺得效果不好、**停用**，獸人用回程式畫的 `FRONT_MON.orcPx`。做法留存：先用 `tools/img-parts.js` 去背，再縮回真正的像素格（每格約 12.5 原圖像素 → `img/orc/orc.png` 79×115），`pixel: true` 放大時不糊；圖上本來就有斧頭，用 `tip` 標刃尖；斷口用像素斷口。程式畫的版本留在 `FRONT_MON.orcPx`。斧頭用同畫風的向量圖 `FRONT.inkAxe`。標題畫面有「測試戰鬥：獸人」（`testFight`，不存檔）。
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

## 介面慣例
- 戰鬥畫面的美術方向：灰黑單色、只留血紅。正面圖（`js/front/` 的 `render`）與牠們手上的武器（`PIX.weapon(k, true)`）輸出時會經過 `PIX.grade` 調色；還沒有正面圖、用側面圖頂著的怪物用 CSS `saturate` 壓色。新增正面怪物時不用自己調灰，照原本的顏色畫即可。
- 正面出手 `frontSwing`：整個上半身跟著出力（`pose` 同時控制位移、縮放、扭腰 `tw`、上身轉 `lean`、頭、主手、另一手、腿）。騎士蓄力把武器拉到左上後方、出手時往畫面深處衝並斜劈；怪物後仰高舉、再撲向鏡頭。劈下的角度不要超過水平太多，不然劍會蓋在騎士背上。
- 血：`spray` 的血線落地會用 `splat` 留下血泊（記進 `blood`，`fx: 1` 是正面座標）；`lensBlood` 是噴到鏡頭上的血漬（`#lens`）；像素傷口有往下流的血與一直在滴的 `.drip`；斷口有不停噴的 `.gush`。
- **介面精簡**（使用者要求 UI 越少越好）：右上怪物面板只剩名字與一句傷勢；部位清單拿掉，改成滑過怪物身上的部位時浮出說明（`partTips` → `#mo [data-part]` 的 `data-tip`：命中率、狀態、招式、拆法）。騎士狀態只留圖示與數字。新功能優先用畫面表現，不要再加面板或說明文字。
- 版面：右上是怪物名牌（名字＋傷勢）與底下最新一行戰況（`.hud .side`）；左下是騎士狀態條與行動列合成一組、沒有邊框（`.dock`）。意圖提示 `#intent` 已隱藏（只靠怪物身上的紅光）。行動只剩攻擊、閃身、喘息、包紮：重擊與防禦按鈕拿掉（引擎還在，模擬會用）。怪物頭上不再跳傷害數字，只有你被打會跳。
- 戰鬥畫面鋪滿整個視窗：場景在 `.stage`（固定 800×470 比例，`ART.STAGE` 定義人物位置與縮放），狀態、部位、行動列都是疊在場景上的小面板。
- 選項一律用圖示按鈕 `.ib`；說明放在 `data-tip`（可以有 `<b>`），滑過時顯示。新選項要在 `icons.js` 畫圖示。
- 物品格子的說明框是另一套：`data-item="種類|欄位|id|價格"`（`tipKey()` 產生），顯示完整數值與比較。不要和 `data-tip` 混用。
- 戰鬥畫面只有正面視角在維護；側面（`VIEW = 'side'`、`ART.scene`、`MON`）是放棄的方案，不要再改它。
- 戰報預設收起，左下角卷軸按鈕打開。

## 像素美術慣例
- `PX = 3`，座標用角色自己的座標，地面是 y = 0，角色面朝 +x，怪物在場景裡會左右翻轉。
- 形狀只有 `capsule`、`ellipse`、`poly` 三種。
- 每層有 `ramp`（由暗到亮的色階），可以加 `bias`、`pattern`；`detail` 裡用 `d.set`、`d.force`、`d.line` 點像素。
- 太細的形狀（寬度不到約兩格）只剩黑色描邊，要加粗。
- 武器的 `.tip`／`.hilt` 標記決定刀光和命中點；新武器要有 `tip`。

## 測試（改完一定要跑）
- **使用者要求測試精簡**：開發中只做最少量的驗證（`node --check`，必要時一隻怪物的冒煙測試或一次小模擬），不要跑大量場次、不要反覆截圖；改平衡數值時才跑整趟模擬。
```bash
node --check js/*.js
```
- 瀏覽器冒煙測試很慢（全部跑要十幾分鐘），開發中**不要每次跑全部**：只指定改到的 1–2 隻，例如 `node tools/smoke.js orc`；改動很大時才跑全部。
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
- 整趟出征通關率（預設長劍／釘頭錘／巨劍）：墓園 69/78/73%、屠宰場 33/37/37%、修道院 10/11/12%（取消擒拿、刀劍相抵，`PLAYER_ACC` 12 → 22 補回來之後重跑）。
  - 模擬用的是一級騎士；實際玩家到後面的區域已經升級。
- 首領勝率（滿血、多 6 點屬性）：主線首領 93–99%，新首領與變種 86–98%。
- 武器同類同級的通關率要接近；等級越高越好（例：長柄 71–74 / 85–89 / 86–90 / 95–97%）。

## 發布與版控
- 每次做完：commit 並 push 到這次對話指定的分支，用一般 push。
  - commit 訊息用繁中，不要寫模型名稱。
- 使用者沒有要求就不要開 PR。
- 線上試玩版是 claude.ai artifact，slug 是 `508868ee-6a10-4455-b623-1ad70d5a9854`。
  - 用 `publish_files` 只上傳改過的 `index.html`、`front.html`、`js/*.js`；**不要上傳 `ref/`**。
  - 需要 `base_version`：先用 `get_artifact` 或 `list_files` 查目前版本。
- 使用者的個人資訊（email 等）不可以寫進任何檔案或外部請求。

## 目前方向：紙娃娃身體＋一刀一刀砍斷
- 使用者要求先拿掉舊的戰鬥花樣，專心做紙娃娃身體與一刀一刀砍斷。`engine.js` 的 `OLD_ON = false` 關掉：倒地／補刀、處決（跪下、斬首、一刀一刀處決）、拆法 `rip` 效果、招式削弱與打斷、隨機斷肢 `dismember`、速度快多出手一次 `extraAction`、反擊天賦。怪物生命歸零就直接死、倒下。雙腿都斷了也照樣攻擊。
- `ui.js` 拿掉怪物身上的紅光提示（`.threat`）與滑過部位的說明。
- 下面「已完成的大項」裡跟這些有關的段落是舊系統，程式還在，只是關掉了；改回 `OLD_ON = true` 會恢復。

## 已完成的大項（細節見 DESIGN.md）
- 部位戰鬥、斷肢、天賦、出身。
- **理智系統已取消**：`engine.js` 的 `SAN_ON = false`（`sanity()` 不作用）、`run.js` 的 `calm()` 回傳 0；畫面上的理智條、教堂、營火禱告都拿掉。原本跟理智有關的天賦／遺物改效果：冷血（出血每回合 −1）、鐵意志（耐力上限 +20）、信仰之盾（生命低於一半閃避 +10）、苦修（開場回 10% 生命）、念珠（開場生命 +5）、香爐（每回合耐力 +3）、十字軍套裝（耐力上限 +15）。
- **擒拿與刀劍相抵暫時取消**：`engine.js` 的 `GRAB_ON`／`BIND_ON` 開關設成 false（程式、畫面、選項都還在，改回 true 就恢復）。原本綁定它們的天賦與遺物改了效果：角力大師（攻擊腿部命中 +10）、格擋大師（防禦時格擋再 +15）、鐵握（重擊命中 +10）、鐵手套（手臂受傷 −2）。
- 斷肢後果：人形怪物的主手（`wieldArm`，權重唯一最高的手臂招式）血量 ×`WIELD_HP`；斷主手傷害 ×0.55，雙臂全斷 ×0.25 且常常只能掙扎；斷一腿一定比你慢；雙腿全斷進入**處決**（`execOptions`／`execute`：斬首、劍柄砸爛、碎顱、釘死、放血、逼問、祈禱）。首領的主手不加血量。
- **生命歸零就進入處決**：`finish()` 對怪物先不判死，改成 `moment = { type: 'execute', kneel: true }`，怪物半跪（`ui.js` 的 `kneel()`：腿收起、身體下沉、頭垂下）。選項 `execOptions`：斬首、碎顱（鈍器）、用拳頭打死、用牠被砍下的肢體砸頭（要有斷肢）、砍斷四肢讓牠流血到死、逼問、祈禱。動畫 `execBeat`、`execDismember`。頭被打爛（要害）時還是直接死。死後的正面圖是側倒躺平（`art.js` 的 `mFall`）。
- 處決動畫在 `ui.js` 的 `playExec`：斬首頭會飛出去落地（`ART.monPart` 給落點），劍柄／錘子連砸五下，頭變成 `crushed` 狀態（`art.js` 畫一攤血肉）。
- 速度：`speed()` 由先攻算出，快的一方累積節奏（`extraAction`），最多兩倍速，滿了同回合多出手一次。暈眩的一方整回合不能動，被打命中 +20。
- 主角命中有 `PLAYER_ACC`（+22）的基本加成。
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
- 打擊停頓（`swing` 的 `res.stop`）、護甲磨損（`engine.js` 的 `wear`／`wearArmor`，碎裂後 `visEq` 把那件從圖上拿掉）。
- 鏡頭層 `#cam`（包住場景與特效層），`ui.js` 的 `camSet` 在寬螢幕稍微拉近。特寫鏡頭試過、效果不好，已拿掉。
- 鎧甲獸人 `warorc`：用騎士的分層穿甲畫（`_skin: 'orc'`），裝備由 `run.js` 的 `ORC_KITS`／`dressOrc` 依深度隨機挑。
- 怪物 18 隻：
  - 雜兵新增墓鼠、骷髏、剝皮獵犬、瘟疫醫生、敲鐘人、石像鬼。
  - 首領池：每區 3 隻，各有第二階段。

- **天賦樹**（取代隨機天賦）：`data.js` 的 `TALENT_TREE`／`talentTiers()`。初階 2–5 級各二選一，6 級選職業（`cls_exe` 處刑人／`cls_guard` 鐵衛／`cls_inq` 獵魔審判官），8／10／12 級職業天賦二選一。`run.js` 的 `talentOffer`／`learn` 依等級給下一層；效果全在 `engine.js` 用 `talents.has`。出身的起始天賦是初階其中一格。角色面板畫整棵樹（`.ttree`）。

- **招式綁部位**（主打方向：「你砍的地方會改變這場戰鬥」）：怪物部位面板寫出每個部位出的招（`.mv`，斷了劃掉）；牠下一招要用的肢體（`combat.threatParts()`）在面板與怪物圖上發紅光（`.threat`）。搶先砍中那個肢體，這招傷害 ×0.55（`this.weakened`，彈出「招式削弱！」）；蓄力時砍中則打斷。

- **淡化怪物 HP**：怪物不顯示生命與部位數字。生命條改成五格模糊條＋描述（`woundMeter`／`WOUND`：還很有精神 → 快不行了），部位寫完好／受傷／重傷／快斷了（`PART_WORD`），戰報裡打怪不寫 `（-N）`（你被打還是有數字）。傷重時怪物圖會喘（`#mo.w2`）、搖晃下沉（`#mo.w3`）。

- **每隻怪物的拆法**：`MONSTERS[id].rip = { 部位: { fx, note } }`，部位第一次被廢掉時觸發（`engine.js` 的 `cripple`）。fx：`fatal` 直接死、`stun` 摔倒暈一回合、`rage` 發狂傷害 +30%（懲罰砍錯）、`weak` 傷害 −40%、`bleed` 出血 +3、`spill` 你理智 −6、`smoke` 你耐力 −15、`none` 沒用。部位面板顯示標籤（`.rip`），說明在 tip。
- **斷肢落地動畫**：`ui.js` 的 `grabLimb`／`dropLimb`。砍斷前記下肢體當下的姿勢，重畫後地上那截（`art.js` 的 `.limb[data-limb]`）先藏起來，用複製從斷口飛出、翻轉、落地彈一下再換回來。頭飛得高、轉一圈；腿幾乎直接倒下。

- **一刀一刀的處決**：怪物跪下後不再給選項按鈕，改成點部位（或 1–6）：手腳就砍斷（`engine.js` 的 `execCut`，`ui.js` 的 `execStrike` 用 `grabLimb`／`dropLimb` 讓肢體飛出），身體是剖腹（`e.gutted`，`guts()` 在軀幹上畫裂口和垂下的腸子），頭就斬首（走原本的 `execute('behead')`，戰鬥結束）。每砍一肢回 5% 生命、剖腹 8%。

- **打擊感與節奏**：砍中怪物時 `#mob` 往後縮（`.flinch`），重擊／斷肢踉蹌（`.reel`）並閃白（`#scene.wflash`），都在 `landHit`。怪物出手前蓄力拉長（460／620ms），再頓一拍才劈下（全身發紅光已拿掉）。
- **痛苦反應**：人形怪物的頭上藏著一張痛苦的臉（`human.js` 的 `painFace`：張嘴露牙、眉頭皺起；`cfg.pain` 可調嘴的位置或設 false），被砍中（`.flinch`／`.reel`）、重傷（`#mo.w3`）、摀傷口時顯示。手臂剛被砍斷時，另一隻手會摀住斷口抖一下再放開（`ui.js` 的 `clutch`，每條斷臂一次）。測試可用 `window._dbg`（`combat`、`clutch()`、`render()`）。
- **斷肢反應**：人形怪物主手被砍斷、另一隻手還在時，會換手撿起武器（`engine.js` 的 `d.offHand`，傷害 ×0.7 而不是 ×0.55；畫面用 `human.js` 的 `armL.alt`）。只斷一條腿時整隻往斷腿那側歪、往下沉（`art.js` 的 `sceneFront`）。

- **攻擊不分部位、條件斷肢**：玩家攻擊一律打軀幹（`autoPart` 對主角回傳 `torso`），畫面只有整隻怪物被砍的震動。斷肢由 `engine.js` 的 `dismember` 觸發：爆擊、一刀超過牠 20% 生命、或牠生命低於一半時每刀 40%，隨機砍斷一隻還完好的手腳（一律當斬斷處理，鈍器也是）。斷肢後果（傷害減半、變慢、處決）照舊。
- **怪物不拿武器**：`human.js` 的 `weaponSvg` 只留 `.tip`／`.hilt` 標記給動畫定位；縫合巨人的錘子拿掉。招式資料裡的武器仍用來算傷害。
- **怪物的臉**：所有人形怪物頭上疊一張臉（`human.js` 的 `painFace`）：無神的圓形發光眼（沒有瞳孔、沒有眉毛、不做表情；`.glow` 會呼吸閃）＋齜牙低吼的尖牙嘴（`.snarl`）；被砍中、重傷、摀傷口時換成暴怒吼叫（`.pain`：嘴往兩側咧開露出牙齦與獠牙；眼睛永遠是同一雙無神發光眼、不變紅；不要做成哀號，也不要畫眉毛（使用者嫌像卡通））。個別調整用 `cfg.face = { eye: [dx, dy], gap, mouth: [dx, dy], w, eyeColor }`，`face: false` 關掉。
- **劃砍（目前只有獸人有內層）**：
  - 出手流程：按攻擊（或 A／空白鍵）先舉劍（`setReady`，`#fight.readying`，舉劍時不跳說明），再按住滑鼠拖曳：刀直接指向游標（`aimTo`，以右肩為圓心，`arm = 角度 + 74`），身體跟著往前送；刀砍到底（深度用完）或穿出怪物的當下就砍下去（`cutNow`／`strikeSlash`，不用等放開；放開時還沒碰到怪物算揮空），從拖到的姿勢直接劈下（`dragPose` → `frontSwing` 的 `quick`，沒有蓄力）。Esc 或再按攻擊放下。數字鍵仍是自動砍（冒煙測試用）。
  - 判定：沿刀痕取樣 `elementsFromPoint` 看劃過哪些 `[data-part]`：頭 3 個樣本以上砍頭，否則砍劃過最多的部位；沒劃到怪物算揮空、不算出手。劃得越快越重（`combat.p._slash` ×0.85–1.2）。
  - **一刀砍多深**：刀是從側面砍進立體的身體，砍進去就停。`ui.js` 的 `cutDepth()`：怪物座標長度 `10 + 基礎傷害×2.5 + 重量×6 + (力量−10)×1.5（雙手 +12）`，換成螢幕像素。從刀最先碰到怪物那點起，在牠身上走滿這個長度就當下出手、刀痕截斷（`strikeSlash` 的 `budget`）；砍中的部位是刀最先碰到的那個。長劍大約砍穿手臂再進身體一點，雙手巨劍能進半個身體。
  - **肉被砍掉一塊**：每道刀痕在 `art.js` 疊三層：刀經過處皮被剖開（mask `sk`）露出解剖層；正中一道砍進去的深溝（暗紅 0.72w＋近黑 0.44w，用內層圖的 alpha 當遮罩 `si`，只畫在身體輪廓裡）；刀進出輪廓的地方整塊身體缺一個 V 形口（`no`，`ui.js` 依每個取樣點底下疊著的部位算進出點，`notch`）。怪物被砍時舊的血傷口（`addWound`）、噴血與鏡頭血漬都取消，只留斷肢斷口噴血。刀穿過怪物、從另一邊出來的當下出手（刀痕完整），停在牠身上放開也算。
  - 刀痕：命中時劃過的每個部位都留刀痕（`cuts`、`ART.setCuts`，部位座標），`art.js` 的 `body` 用 SVG mask 把皮挖開，露出 `def.inner[部位]()` 的解剖圖（`human.js` 的 `anatomy`，`cfg.inner: true`：軀幹是胸肌、肋骨、胸骨、暗紅肺、亂盤鼓脹的腸子（每圈一層、各自打光）；手腳是順肢體的肌肉纖維、筋膜縫、骨頭與骨節；頭是頭骨、眼窩、鼻腔、牙）。有刀痕的部位不再被 `cracks()` 換成破口圖。
  - **分段斷肢**：刀痕投影到肢體軸線（`ART.limbAxis`：肩→肘→腕→手掌尖／髖→膝→踝→腳底）得到 `combat.p._slashT`（0–3）。`engine.js` 依段累積傷害 `P.segs`，到門檻（上臂／大腿 100%、前臂／小腿 70%、手腕／腳踝 45% 部位血量）就從那裡斷，`P.cutT` 記斷點；部位血量歸零也會斷在最後一刀的位置。劃砍出手時不觸發隨機 `dismember`（按鈕自動砍才會）。`art.js` 用垂直軸線的半平面 `clipPath`（`halfPlane`）把肢體切兩截：身上留近端＋斷口噴血，地上躺遠端。
  - **斷肢物理**：`ui.js` 的 `physDrop`：斷下來那截是剛體（切口到末端兩個接觸點），重力、拋出速度、旋轉、落地反彈（0.32）、摩擦、單端著地時重力把另一端扳倒，停下後位置記進 `rest`（`ART.setSev`），之後重畫就躺在那裡。

## 可以接著做的
- 更多事件與遺物；鐵匠修理或強化。
- 墮落騎士仍是舊的向量圖，可以改成像素版放進修道院。
- 首領專屬的戰利品或成就。
- 第四個區域。
