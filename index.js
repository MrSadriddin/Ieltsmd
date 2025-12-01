const express = require('express');
const path = require('path');
const Bytescale = require('@bytescale/sdk');
const nodeFetch = require('node-fetch');
const app = express();

// --- BYTESCALE SOZLAMALARI (O'ZGARTIRING!) ---
const ACCOUNT_ID = "G22nj4H";       // <-- O'zingizning Account ID ni yozing
const API_KEY = "secret_G22nj4HBvmJmwSrNzwMAkrKskWLB";     // <-- BU YERGA 'secret_' BILAN BOSHLANADIGAN KALIT KERAK!

const uploadManager = new Bytescale.UploadManager({ fetchApi: nodeFetch, apiKey: API_KEY });
const fileApi = new Bytescale.FileApi({ fetchApi: nodeFetch, apiKey: API_KEY });
const folderApi = new Bytescale.FolderApi({ fetchApi: nodeFetch, apiKey: API_KEY });

// Barcha fayllar shu papkaga tushadi
const BASE_FOLDER = "/ielts_data";

// --- EXPRESS SETUP ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const SEPARATOR = '#####---SPLIT_HERE---#####';

// --- YORDAMCHI FUNKSIYALAR ---

async function readCloudFile(filePath) {
  try {
    const response = await fileApi.downloadFile({
      accountId: ACCOUNT_ID,
      filePath: filePath
    });
    return await response.text();
  } catch (e) {
    console.error(`[XATO] Faylni o'qib bo'lmadi (${filePath}):`, e.message);
    return null;
  }
}

async function writeCloudFile(filename, content, mimeType = "text/plain") {
  try {
    // Faylni aniq papkaga joylaymiz
    const result = await uploadManager.upload({
      data: content,
      mime: mimeType,
      originalFileName: filename,
      path: {
        folderPath: BASE_FOLDER,
        fileName: filename
      }
    });
    console.log(`[OK] Yuklandi: ${result.filePath}`);
    return result.filePath;
  } catch (e) {
    console.error("[XATO] Yuklashda muammo:", e);
    throw e;
  }
}

async function deleteCloudFile(filePath) {
  try {
    await fileApi.deleteFile({ accountId: ACCOUNT_ID, filePath: filePath });
    console.log(`[OK] O'chirildi: ${filePath}`);
  } catch (e) {
    console.log(`[INFO] O'chirishda ogohlantirish: ${e.message}`);
  }
}

async function loadFullTest(metaFilename) {
  // Agar fayl nomi to'liq path bo'lmasa, papkani qo'shamiz
  const metaPath = metaFilename.startsWith('/') ? metaFilename : `${BASE_FOLDER}/${metaFilename}`;
  
  const metaContent = await readCloudFile(metaPath);
  if (!metaContent) return null;

  try {
    const testData = JSON.parse(metaContent);

    // Sectionlarni parallel yuklash
    const sectionsWithContent = await Promise.all(testData.sections.map(async (sec) => {
      const mdPath = sec.file.startsWith('/') ? sec.file : `${BASE_FOLDER}/${sec.file}`;
      const content = await readCloudFile(mdPath);
      
      let context = '';
      let question = '';

      if (content) {
        const parts = content.split(SEPARATOR);
        context = parts[0] || '';
        question = parts[1] || '';
      }

      return {
        name: sec.name,
        file: sec.file,
        context: context,
        question: question
      };
    }));

    testData.sections = sectionsWithContent;
    return testData;
  } catch (e) {
    console.error("[XATO] JSON Parse Error:", e);
    return null;
  }
}

// --- ROUTES ---

// 1. HOME (List Files - DEBUG BILAN)
// 1. HOME (List Files - DEBUG + FIX)
app.get('/', async (req, res) => {
  try {
    console.log(`[INFO] Papkani tekshiryapman: ${BASE_FOLDER}`);
    
    const result = await folderApi.listFolder({
      accountId: ACCOUNT_ID,
      folderPath: BASE_FOLDER,
      limit: 200
    });

    console.log(`[INFO] Papkada ${result.items.length} ta element topildi.`);
    
    // --- DEBUG UCHUN: Elementlar qanaqa ko'rinishda ekanini ko'ramiz ---
    // Agar yana xato bersa, terminalda shu yozuvni o'qiymiz
    if (result.items.length > 0) {
        console.log("Birinchi element namunasi:", JSON.stringify(result.items[0], null, 2));
    }
    // -------------------------------------------------------------------

    const tests = [];
    
    // --- FIX: 'item.name' bo'lmasa 'item.filePath' ni ishlatamiz ---
    const metaFiles = result.items.filter(item => {
        const fileName = item.name || item.filePath || ""; // Xavfsiz nom olish
        return fileName.endsWith('_meta.json');
    });
    
    console.log(`[INFO] Shundan ${metaFiles.length} tasi Meta fayl.`);

    // Har bir meta faylni o'qib chiqamiz
    for (const item of metaFiles) {
      // filePath aniq bo'lishi kerak
      const content = await readCloudFile(item.filePath);
      
      if (content) {
        try {
          const json = JSON.parse(content);
          
          // Fayl nomini chiroyli qilib olish
          let displayFilename = item.name;
          if (!displayFilename && item.filePath) {
              displayFilename = path.basename(item.filePath);
          }

          tests.push({
            filename: displayFilename, 
            title: json.title,
            mainType: json.mainType,
            subType: json.subType,
            sectionsCount: json.sections ? json.sections.length : 0
          });
        } catch (e) {
          console.error(`[XATO] JSON buzuq: ${item.filePath}`);
        }
      }
    }
    
    // Saralash
    tests.sort((a, b) => b.filename.localeCompare(a.filename));

    res.render('index', { tests });
  } catch (e) {
    console.error("[KRITIK XATO] ListFolder ishlamadi:", e);
    
    if(e.message && e.message.includes("404")) {
        console.log("[INFO] Papka hali mavjud emas, bo'sh ro'yxat qaytarilmoqda.");
        res.render('index', { tests: [] });
    } else {
        res.status(500).send(`Server Xatosi: ${e.message}`);
    }
  }
});

// 2. CREATE STEP 1
app.get('/create/step1', (req, res) => {
  res.render('create_step1');
});

// 3. EDITOR (NEW)
app.get('/create/editor', (req, res) => {
  const { title, mainType, subType } = req.query;
  res.render('create_editor', {
    isEdit: false,
    metaFilename: '',
    title, mainType, subType,
    sections: [{ name: 'Passage 1', context: '', question: '', file: '' }],
  });
});

// 4. EDITOR (EDIT)
app.get('/edit/:filename', async (req, res) => {
  const testData = await loadFullTest(req.params.filename);
  if (!testData) return res.send('Test topilmadi');

  res.render('create_editor', {
    isEdit: true,
    metaFilename: req.params.filename,
    title: testData.title,
    mainType: testData.mainType,
    subType: testData.subType,
    sections: testData.sections,
  });
});

// 5. VIEW
app.get('/view/:filename', async (req, res) => {
  const data = await loadFullTest(req.params.filename);
  if (!data) return res.send('Test topilmadi');
  res.render('view', { data });
});

// 6. READ
app.get('/read/:filename', async (req, res) => {
  const data = await loadFullTest(req.params.filename);
  if (!data) return res.send('Test topilmadi');
  res.render('read', { data });
});

// 7. SAVE (UPLOAD)
app.post('/save', async (req, res) => {
  const { title, mainType, subType, sectionsJSON, metaFilename } = req.body;

  let sectionsFromClient = [];
  try { sectionsFromClient = JSON.parse(sectionsJSON); } 
  catch (e) { return res.send("JSON Xatolik"); }

  let testId = metaFilename ? metaFilename.replace('_meta.json', '') : Date.now().toString();

  try {
    const sectionsForMeta = await Promise.all(sectionsFromClient.map(async (sec, index) => {
      let secFilename = sec.file;
      if (!secFilename || secFilename === '') {
        secFilename = `${testId}_sec_${index + 1}_${Math.floor(Math.random() * 10000)}.md`;
      } else {
        secFilename = path.basename(secFilename);
      }

      const fullContent = `${sec.context || ''}${SEPARATOR}${sec.question || ''}`;
      await writeCloudFile(secFilename, fullContent, "text/markdown");

      return { name: sec.name, file: secFilename };
    }));

    const newMetaFilename = `${testId}_meta.json`;
    const metaData = {
      id: testId, title, mainType, subType,
      sections: sectionsForMeta,
    };

    await writeCloudFile(newMetaFilename, JSON.stringify(metaData, null, 2), "application/json");
    res.redirect('/');
  } catch (e) {
    console.error("Save Error:", e);
    res.send("Saqlashda xatolik: " + e.message);
  }
});

// 8. DELETE
app.post('/delete/:filename', async (req, res) => {
  const metaFilename = req.params.filename;
  try {
    const metaPath = `${BASE_FOLDER}/${metaFilename}`;
    const metaContent = await readCloudFile(metaPath);
    
    if (metaContent) {
      const json = JSON.parse(metaContent);
      if (json.sections) {
        await Promise.all(json.sections.map(async (sec) => {
           const mdPath = sec.file.startsWith('/') ? sec.file : `${BASE_FOLDER}/${sec.file}`;
           await deleteCloudFile(mdPath);
        }));
      }
    }
    await deleteCloudFile(metaPath);
  } catch (e) {
    console.error("Delete Error:", e);
  }
  res.redirect('/');
});

app.listen(3000, () => {
  console.log('Server ishladi: http://localhost:3000');
});