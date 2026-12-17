/* az25d 에만 더한 문구 (../az/i18n.js 와 같은 19개 언어) — 12-16 */
(function(){var X={
ko:{wait:"기다리기",waitMsg:"뱀이 지나가길 기다려요",shallow:"얕은 강",deep:"깊은 강",walkUp:"소년이 내려서 탑을 걸어 올라가요",cusco:"쿠스코 도착!",stuck:"틈에 끼었어요!",okAlt:"통과! (다른 맞는 장비)"},
en:{wait:"Wait",waitMsg:"Waiting for the snake to pass",shallow:"Shallow river",deep:"Deep river",walkUp:"The boy gets out and climbs the tower on foot",cusco:"Arrived in Cusco!",stuck:"Stuck in the gap!",okAlt:"Passed! (another fitting tool)"},
ja:{wait:"待つ",waitMsg:"ヘビが通り過ぎるのを待とう",shallow:"浅い川",deep:"深い川",walkUp:"少年が降りて塔を歩いて登る",cusco:"クスコに到着！",stuck:"すき間にはさまった！",okAlt:"通過！（ほかの合う装備）"},
zhs:{wait:"等待",waitMsg:"等蛇爬过去",shallow:"浅河",deep:"深河",walkUp:"男孩下车，步行登上塔顶",cusco:"到达库斯科！",stuck:"卡在缝里了！",okAlt:"通过！（其他合适装备）"},
zht:{wait:"等待",waitMsg:"等蛇爬過去",shallow:"淺河",deep:"深河",walkUp:"男孩下車，步行登上塔頂",cusco:"抵達庫斯科！",stuck:"卡在縫裡了！",okAlt:"通過！（其他合適裝備）"},
es:{wait:"Esperar",waitMsg:"Esperando a que pase la serpiente",shallow:"Río poco profundo",deep:"Río profundo",walkUp:"El niño baja y sube la torre a pie",cusco:"¡Llegada a Cusco!",stuck:"¡Atascado en la grieta!",okAlt:"¡Pasaste! (otro equipo válido)"},
fr:{wait:"Attendre",waitMsg:"On attend que le serpent passe",shallow:"Rivière peu profonde",deep:"Rivière profonde",walkUp:"Le garçon descend et monte la tour à pied",cusco:"Arrivée à Cusco !",stuck:"Coincé dans la fente !",okAlt:"Passé ! (autre équipement valable)"},
de:{wait:"Warten",waitMsg:"Warten, bis die Schlange vorbei ist",shallow:"Flacher Fluss",deep:"Tiefer Fluss",walkUp:"Der Junge steigt aus und klettert zu Fuß auf den Turm",cusco:"Ankunft in Cusco!",stuck:"In der Lücke stecken geblieben!",okAlt:"Geschafft! (anderes passendes Gerät)"},
pt:{wait:"Esperar",waitMsg:"Esperando a cobra passar",shallow:"Rio raso",deep:"Rio fundo",walkUp:"O menino desce e sobe a torre a pé",cusco:"Chegou a Cusco!",stuck:"Preso na fenda!",okAlt:"Passou! (outro equipamento válido)"},
it:{wait:"Aspetta",waitMsg:"Aspettiamo che il serpente passi",shallow:"Fiume basso",deep:"Fiume profondo",walkUp:"Il ragazzo scende e sale a piedi sulla torre",cusco:"Arrivo a Cusco!",stuck:"Incastrato nella fessura!",okAlt:"Superato! (altro attrezzo adatto)"},
id:{wait:"Tunggu",waitMsg:"Menunggu ular lewat",shallow:"Sungai dangkal",deep:"Sungai dalam",walkUp:"Anak itu turun dan mendaki menara",cusco:"Tiba di Cusco!",stuck:"Terjepit di celah!",okAlt:"Lolos! (alat lain yang cocok)"},
vi:{wait:"Chờ",waitMsg:"Chờ con rắn bò qua",shallow:"Sông cạn",deep:"Sông sâu",walkUp:"Cậu bé xuống xe và đi bộ leo lên tháp",cusco:"Đã đến Cusco!",stuck:"Bị kẹt trong khe!",okAlt:"Qua rồi! (thiết bị phù hợp khác)"},
th:{wait:"รอ",waitMsg:"รอให้งูเลื้อยผ่านไป",shallow:"แม่น้ำตื้น",deep:"แม่น้ำลึก",walkUp:"เด็กชายลงจากรถแล้วเดินขึ้นหอคอย",cusco:"ถึงคุสโกแล้ว!",stuck:"ติดอยู่ในช่อง!",okAlt:"ผ่าน! (อุปกรณ์อื่นที่ใช้ได้)"},
ms:{wait:"Tunggu",waitMsg:"Menunggu ular lalu",shallow:"Sungai cetek",deep:"Sungai dalam",walkUp:"Budak itu turun dan mendaki menara",cusco:"Tiba di Cusco!",stuck:"Tersepit di celah!",okAlt:"Lepas! (alat lain yang sesuai)"},
ar:{wait:"انتظر",waitMsg:"ننتظر حتى يمر الثعبان",shallow:"نهر ضحل",deep:"نهر عميق",walkUp:"ينزل الفتى ويصعد البرج مشيًا",cusco:"وصلت إلى كوسكو!",stuck:"علقت في الشق!",okAlt:"عبرت! (معدّة مناسبة أخرى)"},
mn:{wait:"Хүлээх",waitMsg:"Могой өнгөрөхийг хүлээж байна",shallow:"Гүехэн гол",deep:"Гүн гол",walkUp:"Хүү бууж, цамхаг руу явганаар авирна",cusco:"Куско хүрлээ!",stuck:"Завсарт гацлаа!",okAlt:"Давлаа! (өөр тохирох хэрэгсэл)"},
tr:{wait:"Bekle",waitMsg:"Yılanın geçmesini bekliyoruz",shallow:"Sığ nehir",deep:"Derin nehir",walkUp:"Çocuk iner ve kuleye yürüyerek tırmanır",cusco:"Cusco'ya varıldı!",stuck:"Aralığa sıkıştı!",okAlt:"Geçtin! (uygun başka ekipman)"},
ne:{wait:"पर्खनुहोस्",waitMsg:"सर्प पार हुन पर्खँदै",shallow:"कम गहिरो नदी",deep:"गहिरो नदी",walkUp:"केटा ओर्लेर हिँड्दै धरहरा चढ्छ",cusco:"कुस्को पुगियो!",stuck:"खाडलमा अड्कियो!",okAlt:"पार! (अर्को मिल्ने उपकरण)"},
ru:{wait:"Ждать",waitMsg:"Ждём, пока змея проползёт",shallow:"Мелкая река",deep:"Глубокая река",walkUp:"Мальчик выходит и поднимается на башню пешком",cusco:"Прибыли в Куско!",stuck:"Застрял в щели!",okAlt:"Пройдено! (другое подходящее снаряжение)"}};
for(var k in X){if(AZT[k])for(var j in X[k])AZT[k][j]=X[k][j];}})();
