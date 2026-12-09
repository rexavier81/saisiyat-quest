# 叮叮噹！賽夏族聲音探險家

國小混齡、平板橫式優先的文化闖關網頁。包含文化影片、聲音偵探、平板臀鈴尋寶、文化解謎、蓋章與小禮物。自願穿戴教學用臀鈴為額外活動。

## 使用說明
1. 先將本資料夾上傳到 GitHub 儲存庫根目錄，保留 `assets/intro.mp4`。
2. GitHub 儲存庫 → **Settings** → **Pages** → Build and deployment 選 **Deploy from a branch**，Branch 選 `main`、Folder 選 `/ (root)`，儲存。
3. 網站網址一般為 `https://使用者名稱.github.io/儲存庫名稱/`。若是 `username.github.io` 專用儲存庫，網址會更短。
4. 看完文化影片或圖卡，請每組在關主引導下輪流用教學用臀鈴輕搖一次，再點「我試過了，開始答題」。第一題播放竹管，第二題播放金屬管。進入每題即循環播放，孩子可以邊聽邊選材質，答對就停止。也可自行暫停和繼續播放。
5. 用實拍照片依序找四個線索。點出鏡子、雷女紋、珠串的懸掛位置，以及會碰撞發聲的竹管。四題完成後一起回顧裝飾、構造和聲音的關係，再進入文化解謎。完成後打開禮物盒，由關主蓋章、每人發一份獎勵，再按「下一組」。
6. 「關主設定」提供現場搖奏順序、網頁靜音、答題與慶祝音效和開場方式。開啟音效時，點開禮物盒會播放慶祝音樂。可在「進階設定」切換成現場搖奏或暫時更換錄音。

## 素材及文化說明
- 約 63 秒文化影片（`assets/intro.mp4`）使用台灣華語合成旁白、輕快背景配樂、實拍照片和直接嵌入的繁體中文字幕。族語名稱顯示於影片字卡。建議由賽夏族文化工作者確認旁白用語與實物使用規範。
- 聲音偵探使用活動方提供的竹管與金屬管錄音。若平板未開始播放，孩子可以點「播放聲音」。網頁靜音或錄音播放失敗時，畫面會顯示現場搖奏指引。
- 尋寶及影片使用活動方提供的臀鈴實拍照片。文化背景可參閱[原民會賽夏族介紹](https://www.cip.gov.tw/zh-tw/tribe/grid-list/8DF9561F4FCC6AF4D0636733C6861689/info.html?cumid=8F19BF08AE220D65)與[國家文化記憶庫臀鈴資料](https://tcmb.culture.tw/zh-tw/detail?id=255440&indexCode=Culture_Object)。
- 雷女紋關卡使用 Benson KC Fang 拍攝的《賽夏族臀鈴上的雷女紋》，已縮小尺寸。紋樣解說參考國立臺灣博物館的典藏資料。[照片原圖](https://commons.wikimedia.org/wiki/File:Saisiyat_pattern_of_the_Goddess_of_Thunder.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · [臀鈴典藏](https://collections.culture.tw/Object?RNO=QVQwMDQ1ODI%3D&SYSUID=13) · [雷女故事與織紋](https://collections.culture.tw/ntm_collectionsweb/Collection?GID=MIMCM6MAM8M2)
- 「找雷女紋」答對後可展開活動方提供的臀鈴構造圖，對照圖上的雷女紋標示。
- 文化重點：賽夏族巴斯達隘（矮靈祭）與臀鈴的祭儀關聯；竹管／金屬管聲音的觀察；辨識材料及構造。避免競速穿戴或模仿正式祭儀。

## 文化解謎照片
- 苗栗海口國小運動會接力賽。曾成訓攝，2014 年。[Wikimedia Commons 原圖](https://commons.wikimedia.org/wiki/File:2014-11-15_Relay_race_on_the_Sports_day_of_Haikou_Elementary_School_%28Zhunan%29.jpg)，[CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)，已縮小尺寸。

## 活動建議時間
- 文化影片約 1 分鐘（可於關主設定切換成圖卡）
- 實作時間依每組人數調整
- 聲音偵探 25 秒
- 臀鈴尋寶 35 秒
- 文化解謎 30 秒
- 蓋章及領小禮物 25 秒
- 餘下約 25 秒做換場與彈性體驗。實際速度取決於年齡、人數和場地噪音。

## 網路／離線
第一次請連網開啟 GitHub Pages 網址，讓 Service Worker 預先快取網頁、影片與兩段錄音。快取完成後，可以離線開啟網站、播放錄音，以及播放與拖曳影片進度。活動前請在實際使用的平板上切斷網路確認，尤其在瀏覽器清除網站資料後。請使用 GitHub Pages 的 HTTPS 網址或本機 HTTP 伺服器測試離線。

連網重新開啟網頁時優先取用網站最新版本。闖關途中若顯示「新版已就緒」，可在這組結束後按「載入新版」。發布新版本時，同步更新 `index.html` 的 CSS、JavaScript 版本參數及 `sw.js` 的 `RELEASE`。

## 注意
正式活動前，請依教具製作者與文化工作者指示決定可否示範發聲、穿戴和使用方式。所有兒童均可不穿戴而完成闖關。未蒐集學生姓名及學號，沒有雲端成績儲存。
