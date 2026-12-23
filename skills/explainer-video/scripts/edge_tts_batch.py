# 由 voice.mjs 呼叫。從 stdin 讀 [{key, text, voice, rate}]，在目前資料夾寫出 key.mp3 和 key.json（逐字時間）
import asyncio, json, sys
import edge_tts

async def one(job):
    c = edge_tts.Communicate(job["text"], job["voice"], rate=job.get("rate") or "+0%", boundary="WordBoundary")
    audio, words = b"", []
    async for x in c.stream():
        if x["type"] == "audio":
            audio += x["data"]
        elif x["type"] == "WordBoundary":
            words.append((x["offset"] / 1e7, x["duration"] / 1e7, x["text"]))
    text, n = job["text"], len(job["text"])
    start, end, at = [None] * n, [None] * n, 0
    for s, d, w in words:  # 把每個詞的時間攤到字
        i = text.find(w, at)
        if i < 0:
            continue
        for k in range(len(w)):
            start[i + k], end[i + k] = s + d * k / len(w), s + d * (k + 1) / len(w)
        at = i + len(w)
    prev = 0.0
    for i in range(n):  # 標點沒有時間，接在前一個字後面
        if start[i] is None:
            start[i] = end[i] = prev
        prev = end[i]
    with open(job["key"] + ".mp3", "wb") as f:
        f.write(audio)
    with open(job["key"] + ".json", "w", encoding="utf-8") as f:
        json.dump({"text": text, "start": start, "end": end}, f, ensure_ascii=False)
    print("錄好 " + job["name"], flush=True)

async def main():
    lost, dead = [], set()  # dead：試滿還不通的聲音。常常只有某一個聲音壞掉，其他的照錄
    for job in json.load(sys.stdin):
        for wait in (3, 10, 0):
            if job["voice"] in dead:
                break
            try:
                await one(job)
                break
            except (ValueError, TypeError):  # 聲音名稱或語速寫錯，重試沒有用
                raise
            except Exception as e:
                print(job["name"] + " 沒錄成（" + type(e).__name__ + "）" + ("，%d 秒後再試" % wait if wait else ""), flush=True)
                if not wait:
                    dead.add(job["voice"])
                await asyncio.sleep(wait)
        if job["voice"] in dead:
            lost.append(job["name"])
    if lost:
        print("還缺：" + "、".join(lost) + "\n現在不通的聲音：" + "、".join(sorted(dead)), flush=True)
        sys.exit(1)

asyncio.run(main())
