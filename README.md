# API Test Evidence

เปลี่ยนผลทดสอบ API เป็นไฟล์ HTML ที่เปิดดูแบบออฟไลน์ได้ เลือกเคสและขั้นตอนเพื่อคัดลอกรูป PNG ไปวางในใบงาน QA ได้ทันที ในภาพมี Case ID, เวลา UTC, Method, URL, Request Body, HTTP Status, เวลาในการตอบ และ Response

รองรับการใช้เป็น **Codex skill** และ **Node.js CLI** โดยไม่ต้องติดตั้ง npm packages

## ลองในเครื่อง

ใช้ Node.js 20 ขึ้นไป รันจากโฟลเดอร์ที่ต้องการเก็บรายงาน

```sh
git clone https://github.com/Fernlizer/api-test-evidence.git
node api-test-evidence/scripts/demo.mjs demo.html
```

เปิด `demo.html` ใน Chrome หรือ Edge เลือก T01 แล้วสลับขั้นตอน Create → Poll → Download หรือลอง T02 ที่คาดหวัง HTTP 422 พร้อมรหัส FORMAT

- **Copy image** คัดลอกภาพไปวางด้วย Ctrl+V หรือ ⌘V
- **Save PNG** บันทึกภาพเมื่อเบราว์เซอร์ไม่ให้ใช้ clipboard
- **Copy cURL** คัดลอกคำขอไป Import ใน Postman แล้วกำหนด `{{access_token}}` และแทนค่าที่ถูกซ่อนก่อนยิง
- **Expected and recorded data** แสดงเกณฑ์และข้อมูลที่บันทึกไว้ของขั้นตอนนั้น

เดโมใช้ HTTP server ชั่วคราวบน loopback และข้อมูลสมมติ รวมถึงไฟล์ที่จำลองเฉพาะส่วนหัว PDF ภาพในรายงานวาดจากผล API ที่บันทึกไว้ ควรระบุแหล่งที่มานี้หาก QA กำหนดให้ใช้ภาพจาก Postman โดยเฉพาะ

## ติดตั้งเป็น Codex skill

ถ้ายังไม่ได้ clone ให้รันคำสั่งนี้ หรือคัดลอกโฟลเดอร์ repo ไปที่เดียวกัน

```sh
git clone https://github.com/Fernlizer/api-test-evidence.git ~/.codex/skills/api-test-evidence
```

เปิด session ใหม่ แล้วลองใช้ข้อความนี้

> ใช้ $api-test-evidence อ่านเคส QA จากไฟล์ที่แนบ เก็บ ID และ Expected เดิม เตรียม suite สำหรับระบบทดสอบที่ระบุ ใช้ API_TOKEN จาก environment รันเฉพาะเคสที่อนุญาต สร้าง HTML พร้อมรูปคัดลอกได้ แล้วสรุป PASS / FAIL / BLOCKED พร้อมเหตุผล

## ใช้กับ API ของทีม

1. คัดลอก [examples/demo.json](examples/demo.json) เป็นไฟล์ส่วนตัว เช่น `suite.json` นอก repo เปลี่ยน `title`, `origin` และ `cases` ให้ตรงกับระบบ ตรวจรายการคำขอทั้งหมดก่อนรัน เพราะ POST สามารถสร้างข้อมูลจริงได้
2. กำหนด `origin` เป็น HTTPS เช่น `https://qa.example.org` ใส่ path เต็มของ API ในแต่ละ step หากตั้ง `API_ORIGIN` ตัวแปรนี้จะทับ origin ในไฟล์ จึงควรตรวจค่าก่อนส่ง token
3. ถ้าใช้ Bearer ให้เพิ่ม `"auth": true` ที่ระดับ suite และส่ง `API_TOKEN` ผ่าน environment จากระบบจัดการความลับของทีม ตัวอย่างสำหรับ Bash ด้านล่างซ่อนค่าขณะพิมพ์
4. ใช้ชื่อผลลัพธ์ใหม่ทุกครั้ง โปรแกรมป้องกันการเขียนทับไฟล์เดิม เปิดไฟล์เพื่อตรวจผลได้โดยไม่ต้องยิงซ้ำ

```bash
read -rsp 'API token> ' API_TOKEN
export API_TOKEN
node api-test-evidence/scripts/run.mjs suite.json run-01.html
unset API_TOKEN
```

### รูปแบบ JSON

| ตำแหน่ง | การใช้งาน |
|---|---|
| suite | `title`, `origin`, `cases` และตัวเลือก `headers` สำหรับข้อมูลทั่วไป, `auth`, `hide` สำหรับรายชื่อ key ที่ต้องซ่อนเพิ่ม |
| case | `id`, `name`, `steps` ตามลำดับ หรือ `blocked` พร้อมเหตุผล เช่น ขาดบัญชีทดสอบ |
| step | `name`, `method` (ค่าเริ่มต้น GET), `path`, `body` แบบ JSON, `status` เป็นตัวเลข HTTP ที่คาดหวัง และ `auth` สำหรับ override |
| fields | ตรวจค่าแบบตรงตัว ใช้จุดคั่น key ซ้อน เช่น `{"error.code":"FORMAT"}` การได้ HTTP ตรงเพียงอย่างเดียวจึงอาจยัง FAIL |
| save | `{"job":"data.id"}` เก็บค่าจาก response เพื่อใช้ `{{job}}` ใน path, body หรือ fields ของขั้นต่อไปภายในเคสเดียวกัน ค่าที่แทนจะเป็น string |
| poll | ใช้กับ GET กำหนด `field`, `pending`, `attempts` (สูงสุด 60) และ `ms` รอเฉพาะสถานะที่ระบุ ตรวจ terminal state ด้วย fields เสมอ |
| file | `pdf` หรือ `xlsx` ตรวจ prefix PDF หรือ ZIP พร้อมขนาดและ SHA-256 โดยไม่บันทึกเนื้อไฟล์ การตรวจนี้ยังไม่ยืนยันความถูกต้องของเอกสาร |
| downloadOrigins | รายการ HTTPS origin ที่อนุญาตสำหรับ GET ไฟล์นอกระบบ เช่น `["https://files.example.org"]` ต้องเป็น URL ปลายทางโดยตรง ขั้น file จะไม่ส่ง Bearer หรือ headers ของ suite |

**ผลลัพธ์** โปรแกรมหยุดขั้นถัดไปของเคสเมื่อพบข้อผิดพลาดและทำเคสอื่นต่อ เก็บทุกครั้งที่ poll รหัสออก 0 เมื่อผ่านทั้งหมด, 1 เมื่อมี FAIL หรือโปรแกรมผิดพลาด, 2 เมื่อมี BLOCKED โดยไม่มี FAIL ดูไฟล์ผลและข้อความผิดพลาดร่วมกัน สถานะบนภาพเป็นผลรวมของเคส เลือกขั้นตอนเพื่อตรวจ HTTP แต่ละครั้ง ภาพยาวเกิน 480 บรรทัดจะมีข้อความแจ้งการตัด ให้ดูรายละเอียดเต็มใน HTML

**ความปลอดภัย** ใช้เฉพาะ suite ที่ตรวจสอบแล้วกับระบบที่ได้รับอนุญาต ห้ามใส่ secret ลงใน headers หรือไฟล์ตัวอย่าง โปรแกรมซ่อน token ที่กำหนด คีย์อ่อนไหวทั่วไป และ query ของ URL แบบเต็ม แต่ข้อมูลส่วนบุคคลในข้อความอิสระ เส้นทาง URL หรือชื่อคีย์เฉพาะระบบอาจยังปรากฏ เพิ่ม `"hide":["owner","customerId"]` ตามความเหมาะสม ตรวจ HTML และ PNG ก่อนส่งต่อ เก็บผลจริงในพื้นที่ส่วนตัว หลีกเลี่ยงไฟล์ตอบกลับขนาดใหญ่เพราะโปรแกรมอ่านเข้า memory ทั้งไฟล์
