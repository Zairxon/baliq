'use strict';
/* Shared by the reception app (app.js) and the customer app (zakaz/client.js). */
const LANGS=[['uzc','Ўзбекча','ЎЗ'],['uzl','O‘zbekcha','UZ'],['ru','Русский','RU'],['en','English','EN']];
const T={
desk:['Касса','Kassa','Касса','Cash desk'],
open:['Буюртмалар','Buyurtmalar','Заказы','Orders'],
done:['Берилган','Berilgan','Выданные','Handed over'],
add:['Янги буюртма','Yangi buyurtma','Новый заказ','New order'],
edit:['{n}-буюртма','{n}-buyurtma','Заказ № {n}','Order No. {n}'],
kind:['Балиқ тури','Baliq turi','Вид рыбы','Fish'],
phone:['Мижоз рақами','Mijoz raqami','Номер клиента','Customer phone'],
name:['Исми','Ismi','Имя','Name'],
opt:['(шарт эмас)','(shart emas)','(необязательно)','(optional)'],
kg:['кг','kg','кг','kg'],
weight:['Вазни','Vazni','Вес','Weight'],
save:['Сақлаш','Saqlash','Сохранить','Save'],
give:['Берилди','Berildi','Выдан','Handed over'],
accept:['Қабул қилиш','Qabul qilish','Принять','Accept'],
fromapp:['Мижоз иловасидан','Mijoz ilovasidan','Из приложения клиента','From the customer app'],
back:['Қайтариш','Qaytarish','Вернуть в заказы','Move back to orders'],
total:['Жами','Jami','Всего','Total'],
today:['Бугун','Bugun','Сегодня','Today'],
none:['Ҳозирча буюртма йўқ','Hozircha buyurtma yo‘q','Заказов пока нет','No orders yet'],
none_d:['Берилган буюртмалар шу ерда туради','Berilgan buyurtmalar shu yerda turadi','Здесь будут выданные заказы','Handed-over orders will appear here'],
older:['Олдингиларини кўрсатиш','Oldingilarini ko‘rsatish','Показать более ранние','Show earlier'],
e_fish:['Балиқ турини танланг','Baliq turini tanlang','Выберите вид рыбы','Choose a fish'],
e_kg:['{f}: вазнини киритинг','{f}: vaznini kiriting','{f}: укажите вес','{f}: enter the weight'],
e_ph:['Нотўғри рақам: 9 та рақам бўлиши керак','Noto‘g‘ri raqam: 9 ta raqam bo‘lishi kerak','Неверный номер: нужно 9 цифр','Wrong number: 9 digits needed'],
e_name:['Номини ёзинг','Nomini yozing','Напишите название','Enter the name'],
e_dup:['«{f}» рўйхатда бор','«{f}» ro‘yxatda bor','«{f}» уже есть в списке','“{f}” is already in the list'],
e_store:['Сақланмади: телефон хотираси тўлган','Saqlanmadi: telefon xotirasi to‘lgan','Не сохранено: память телефона заполнена','Not saved: phone storage is full'],
e_gone:['Мижоз бу буюртмани бекор қилган','Mijoz bu buyurtmani bekor qilgan','Клиент уже отменил этот заказ','The customer has already cancelled this order'],
s_add:['Буюртма сақланди','Buyurtma saqlandi','Заказ сохранён','Order saved'],
s_acc:['{n}-буюртма қабул қилинди','{n}-buyurtma qabul qilindi','Заказ № {n} принят','Order No. {n} accepted'],
s_give:['{n}-буюртма берилди','{n}-buyurtma berildi','Заказ № {n} выдан','Order No. {n} handed over'],
s_back:['{n}-буюртма қайтарилди','{n}-buyurtma qaytarildi','Заказ № {n} снова в заказах','Order No. {n} is back in orders'],
s_del:['{n}-буюртма ўчирилди','{n}-buyurtma o‘chirildi','Заказ № {n} удалён','Order No. {n} deleted'],
s_new:['Мижоздан янги буюртма: № {n}','Mijozdan yangi buyurtma: № {n}','Новый заказ от клиента: № {n}','New customer order: No. {n}'],
s_ccl:['Мижоз {n}-буюртмани бекор қилди','Mijoz {n}-buyurtmani bekor qildi','Клиент отменил заказ № {n}','The customer cancelled order No. {n}'],
q_del:['{n}-буюртма ўчирилсинми?','{n}-buyurtma o‘chirilsinmi?','Удалить заказ № {n}?','Delete order No. {n}?'],
q_dela:['{n}-буюртма ўчирилсинми? Мижоз уни «Бекор қилинган» деб кўради.','{n}-buyurtma o‘chirilsinmi? Mijoz uni «Bekor qilingan» deb ko‘radi.','Удалить заказ № {n}? Клиент увидит, что он отменён.','Delete order No. {n}? The customer will see it as cancelled.'],
q_fish:['«{f}» рўйхатдан ўчирилсинми? Мижозлар уни буюртма қила олмайди.','«{f}» ro‘yxatdan o‘chirilsinmi? Mijozlar uni buyurtma qila olmaydi.','Убрать «{f}» из списка? Клиенты не смогут её заказать.','Remove “{f}” from the list? Customers will not be able to order it.'],
q_close:['Буюртма сақланмади. Ёпилсинми?','Buyurtma saqlanmadi. Yopilsinmi?','Заказ не сохранён. Закрыть?','The order is not saved. Close it?'],
del:['Ўчириш','O‘chirish','Удалить','Delete'],
close:['Ёпиш','Yopish','Закрыть','Close'],
no_:['Йўқ','Yo‘q','Нет','No'],
set:['Созламалар','Sozlamalar','Настройки','Settings'],
fish_h:['Ном фақат танланган тилда ўзгаради. Бошқа тилдагисини ёзиш учун созламаларда тилни алмаштиринг.','Nom faqat tanlangan tilda o‘zgaradi. Boshqa tildagisini yozish uchun sozlamalarda tilni almashtiring.','Название меняется только на выбранном языке. Чтобы написать его на другом, переключите язык в настройках.','The name changes only in the selected language. To enter it in another one, switch the language in settings.'],
ltr:['л','l','л','l'],
left:['Қолди: {n}','Qoldi: {n}','Осталось {n}','{n} left'],
out:['Тугади','Tugadi','Закончилось','Sold out'],
e_left:['{f}: фақат {n} қолди','{f}: faqat {n} qoldi','{f}: осталось только {n}','{f}: only {n} left'],
e_stock:['Бунча қолмади. Рўйхат янгиланди, миқдорни текширинг','Buncha qolmadi. Ro‘yxat yangilandi, miqdorni tekshiring','Столько уже нет. Список обновлён, проверьте количество','Not enough left. The list is updated, check the quantity'],
stock:['Омбор','Ombor','Склад','Stock'],
s_low:['Тугаяпти','Tugayapti','Заканчивается','Running low'],
m_in:['Кирим','Kirim','Приход','Delivery'],
m_adj:['Қайта санаш','Qayta sanash','Пересчёт','Recount'],
q_in:['Қанча келтирилди','Qancha keltirildi','Сколько принесли','Quantity delivered'],
q_adj:['Аслида қанча қолди','Aslida qancha qoldi','Сколько осталось на самом деле','Quantity actually left'],
adj_h:['Ҳали берилмаган буюртмаларга ажратилганини ҳисобга олманг. Дастур бўйича қолдиқ: {n}','Hali berilmagan buyurtmalarga ajratilganini hisobga olmang. Dastur bo‘yicha qoldiq: {n}','Не считайте то, что отложено на ещё не выданные заказы. По программе осталось: {n}','Leave out what is set aside for orders not handed over yet. Left by the app: {n}'],
buy:['1 {u} учун харид нархи','1 {u} uchun xarid narxi','Цена закупки за 1 {u}','Purchase price per 1 {u}'],
lim:['Эслатиш қолдиғи','Eslatish qoldig‘i','Напомнить при остатке','Remind when left'],
no_mv:['Кирим ҳали ёзилмаган','Kirim hali yozilmagan','Приход ещё не записан','No delivery recorded yet'],
hist:['Омбор тарихи','Ombor tarixi','История склада','Stock history'],
sauce_h:['Соус ва идишлар','Sous va idishlar','Соус и посуда','Sauce and containers'],
por_n:['1 порцияда {n}','1 porsiyada {n}','В порции {n}','{n} per portion'],
por_0:['1 порцияда неча литр экани кўрсатилмаган','1 porsiyada necha litr ekani ko‘rsatilmagan','Не указано, сколько литров в порции','Litres per portion not set'],
por_need:['Фойдани кўриш учун омборда 1 порциядаги литрни киритинг: {f}','Foydani ko‘rish uchun omborda 1 porsiyadagi litrni kiriting: {f}','Чтобы видеть прибыль, укажите на складе, сколько литров в порции: {f}','To see the profit, enter the litres per portion in stock: {f}'],
cost_s:['Таннархи соус ва идиш нархидан ўзи ҳисобланади','Tannarxi sous va idish narxidan o‘zi hisoblanadi','Себестоимость считается сама: соус плюс посуда','The cost price is calculated from the sauce and the container'],
day_b:['Кунни ёпиш','Kunni yopish','Закрыть день','Close the day'],
day_a:['Қайта ёпиш','Qayta yopish','Закрыть ещё раз','Close again'],
day_c:['{d} куни соат {h} да ёпилди','{d} kuni soat {h} da yopildi','День {d} закрыт в {h}','{d} was closed at {h}'],
day_ch:['Ёпилгандан кейин ҳисоб ўзгарди. Ёпилганда тушум: {n}','Yopilgandan keyin hisob o‘zgardi. Yopilganda tushum: {n}','После закрытия отчёт изменился. Выручка при закрытии: {n}','The report has changed since closing. Revenue at closing: {n}'],
day_o:['Ҳали берилмаган буюртмалар: {n}. Улар бу кун ҳисобига кирмайди.','Hali berilmagan buyurtmalar: {n}. Ular bu kun hisobiga kirmaydi.','Ещё не выданы заказы: {n}. В итоги дня они не войдут.','Orders not handed over yet: {n}. They will not be in the day’s totals.'],
c_h:['Кассадаги нақд пул','Kassadagi naqd pul','Наличные в кассе','Cash in the till'],
c_start:['Кун бошидаги пул','Kun boshidagi pul','Было на начало дня','At the start of the day'],
c_card:['Карта ёки ўтказма билан тўланган','Karta yoki o‘tkazma bilan to‘langan','Оплачено картой или переводом','Paid by card or transfer'],
c_out:['Кассадан олинган','Kassadan olingan','Взято из кассы','Taken from the till'],
c_have:['Ҳозир кассада бор','Hozir kassada bor','Сейчас в кассе','In the till now'],
c_help:['Кассадаги пулни санаб ёзинг, фарқини илова ўзи ҳисоблайди. Бўш қолса, кун ҳисоб-китобсиз ёпилади.','Kassadagi pulni sanab yozing, farqini ilova o‘zi hisoblaydi. Bo‘sh qolsa, kun hisob-kitobsiz yopiladi.','Пересчитайте деньги и впишите, разницу касса посчитает сама. Если оставить пустым, день закроется без сверки.','Count the cash and enter it, the difference is worked out for you. Leave it empty to close the day without a cash check.'],
c_must:['Бўлиши керак','Bo‘lishi kerak','Должно быть','Should be'],
c_less:['Камомад','Kamomad','Недостача','Short'],
c_more:['Ортиқча','Ortiqcha','Излишек','Over'],
c_ok:['Нақд пул тўғри чиқди','Naqd pul to‘g‘ri chiqdi','Наличные сошлись','The cash matches'],
e_have:['Ҳозир кассада қанча пул борлигини киритинг','Hozir kassada qancha pul borligini kiriting','Укажите, сколько сейчас в кассе','Enter how much is in the till now'],
e_card:['Карта билан тўланган сумма тушумдан катта','Karta bilan to‘langan summa tushumdan katta','Оплата картой больше выручки за день','Card payments are more than the day’s revenue'],
cal_b:['Кун ёки давр танлаш','Kun yoki davr tanlash','Выбрать день или период','Choose a day or period'],
cal_h:['Бир кун учун кунни бир марта босинг. Давр учун биринчи ва охирги кунни босинг.','Bir kun uchun kunni bir marta bosing. Davr uchun birinchi va oxirgi kunni bosing.','Для одного дня нажмите на него один раз. Для периода нажмите первый и последний день.','Tap once for a single day. For a period, tap the first and the last day.'],
cal_ok:['Кўрсатиш: {d}','Ko‘rsatish: {d}','Показать: {d}','Show: {d}'],
cal_0:['Кунни танланг','Kunni tanlang','Выберите день','Choose a day'],
cal_l:['Юкланмоқда…','Yuklanmoqda…','Загружается…','Loading…'],
cal_p:['Олдинги ой','Oldingi oy','Предыдущий месяц','Previous month'],
cal_n:['Кейинги ой','Keyingi oy','Следующий месяц','Next month'],
e_long:['Давр бир йилдан ошмасин','Davr bir yildan oshmasin','Период не может быть больше года','The period can be a year at most'],
cal_m:['Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь','Yanvar Fevral Mart Aprel May Iyun Iyul Avgust Sentabr Oktabr Noyabr Dekabr','Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь','January February March April May June July August September October November December'],
cal_w:['Ду Се Чо Па Жу Ша Як','Du Se Ch Pa Ju Sh Ya','Пн Вт Ср Чт Пт Сб Вс','Mo Tu We Th Fr Sa Su'],
grip:['Жойини ўзгартириш: {f}','Joyini o‘zgartirish: {f}','Переместить: {f}','Move: {f}'],
day_h:['Ёпилган кунлар','Yopilgan kunlar','Закрытые дни','Closed days'],
s_day:['{d} куни ёпилди. Тушум: {n}','{d} kuni yopildi. Tushum: {n}','День {d} закрыт. Выручка: {n}','{d} is closed. Revenue: {n}'],
box_h:['Қутилар','Qutilar','Коробки','Boxes'],
cap:['1 қутига балиқ','1 qutiga baliq','Рыбы в 1 коробку','Fish per box'],
cap_h:['Буюртмада қутилар сони шунга қараб ўзи қўйилади, уни ўзгартириш мумкин.','Buyurtmada qutilar soni shunga qarab o‘zi qo‘yiladi, uni o‘zgartirish mumkin.','По этому числу касса сама ставит количество коробок в заказе, его можно поправить.','The number of boxes in an order is filled in from this, and it can be changed.'],
cap_1:['1 қутига {n} гача балиқ','1 qutiga {n} gacha baliq','В 1 коробку до {n} рыбы','Up to {n} of fish per box'],
cap_0:['1 қутига неча кг кириши кўрсатилмаган','1 qutiga necha kg kirishi ko‘rsatilmagan','Не указано, сколько кг в 1 коробке','Kilograms per box not set'],
box_n:['Нечта қути','Nechta quti','Сколько коробок','Number of boxes'],
box_o:['Қутилар: {n}','Qutilar: {n}','Коробок: {n}','Boxes: {n}'],
e_box:['Қутилар сонини рақам билан киритинг','Qutilar sonini raqam bilan kiriting','Укажите количество коробок числом','Enter the number of boxes'],
r_box:['Қутилар таннархи','Qutilar tannarxi','Расход на коробки','Cost of boxes'],
r_boxn:['Ишлатилган қутилар','Ishlatilgan qutilar','Использовано коробок','Boxes used'],
oil_h:['Қозон учун ёғ','Qozon uchun yog‘','Масло для казана','Oil for the pots'],
use_b:['Қозонга қуйиш','Qozonga quyish','Залить в казан','Pour into a pot'],
m_use:['Қозонга қуйилди','Qozonga quyildi','Залито в казан','Poured into a pot'],
q_use:['Қанча қуйдингиз','Qancha quydingiz','Сколько залили','Quantity poured'],
use_h:['Янги қуйилган ва устига қўшилган ёғни ҳам ёзинг. Омборда: {n}','Yangi quyilgan va ustiga qo‘shilgan yog‘ni ham yozing. Omborda: {n}','Записывайте и новую заливку, и долив. На складе: {n}','Record both a fresh fill and a top-up. In stock: {n}'],
s_use:['Қозонга қуйилди: {f}, {n}','Qozonga quyildi: {f}, {n}','Залито в казан: {f}, {n}','Poured into a pot: {f}, {n}'],
e_use:['Аввал киримни ёзинг: {f}','Avval kirimni yozing: {f}','Сначала запишите приход: {f}','Record a delivery first: {f}'],
q_uover:['Дастур бўйича омборда атиги {n}. Барибир ёзилсинми?','Dastur bo‘yicha omborda atigi {n}. Baribir yozilsinmi?','По программе на складе только {n}. Всё равно записать?','The app shows only {n} in stock. Record anyway?'],
r_oil:['Ёғ сарфи','Yog‘ sarfi','Расход масла','Oil used'],
r_oill:['Қуйилган ёғ','Quyilgan yog‘','Залито масла','Oil poured'],
r_oilkg:['1 кг балиққа ёғ','1 kg baliqqa yog‘','Масла на 1 кг рыбы','Oil per 1 kg of fish'],
hist_0:['Биринчи киримни ёзинг, шундан кейин қолдиқ ўзи ҳисобланади','Birinchi kirimni yozing, shundan keyin qoldiq o‘zi hisoblanadi','Запишите первый приход, дальше остаток считается сам','Record the first delivery and the stock will be counted from then on'],
s_in:['Кирим ёзилди: {f}, {n}','Kirim yozildi: {f}, {n}','Приход записан: {f}, {n}','Delivery recorded: {f}, {n}'],
s_adj:['Қолдиқ тузатилди: {f}, {n}','Qoldiq tuzatildi: {f}, {n}','Остаток исправлен: {f}, {n}','Stock corrected: {f}, {n}'],
s_mdel:['Ёзув ўчирилди: {f}, {n}','Yozuv o‘chirildi: {f}, {n}','Запись удалена: {f}, {n}','Entry deleted: {f}, {n}'],
q_mv:['Ёзув ўчирилсинми: {f}, {n}? Қолдиқ қайта ҳисобланади.','Yozuv o‘chirilsinmi: {f}, {n}? Qoldiq qayta hisoblanadi.','Удалить запись: {f}, {n}? Остаток пересчитается.','Delete the entry: {f}, {n}? The stock will be recalculated.'],
q_over:['Омборда буюртмадагидан кам: {f}. Барибир сақлансинми?','Omborda buyurtmadagidan kam: {f}. Baribir saqlansinmi?','На складе меньше, чем в заказе: {f}. Всё равно сохранить?','There is less in stock than in the order: {f}. Save anyway?'],
e_item:['Маҳсулотни танланг','Mahsulotni tanlang','Выберите товар','Choose an item'],
e_q:['Миқдорни рақам билан киритинг','Miqdorni raqam bilan kiriting','Укажите количество числом','Enter the quantity as a number'],
e_buy:['Харид нархини киритинг','Xarid narxini kiriting','Укажите цену закупки','Enter the purchase price'],
e_wait:['Аввал интернетга уланинг, қолдиқ янгиланиши керак','Avval internetga ulaning, qoldiq yangilanishi kerak','Сначала нужна связь, чтобы обновить остаток','A connection is needed first to refresh the stock'],
r_buy:['Харид қилинди','Xarid qilindi','Закуплено','Purchased'],
r_loss:['Қайта санашда камайди','Qayta sanashda kamaydi','Списано при пересчёте','Written off at recount'],
fish_b:['Балиқ','Baliq','Рыба','Fish'],
q_rdy:['Буюртма қачон тайёр бўлади?','Buyurtma qachon tayyor bo‘ladi?','Когда будет готов заказ?','When will the order be ready?'],
hrs:['Соат','Soat','Часы','Hours'],
mnts:['Дақиқа','Daqiqa','Минуты','Minutes'],
when_:['Қачон керак','Qachon kerak','Когда нужно','When needed'],
asap:['Ҳозир','Hozir','Сейчас','Now'],
at_time:['Вақтни танлаш','Vaqtni tanlash','Ко времени','Set a time'],
by_h:['{h} га','{h} ga','К {h}','For {h}'],
q_want:['Буюртма соат нечага керак?','Buyurtma soat nechaga kerak?','К какому времени нужен заказ?','What time do you need the order?'],
early:['Бугун, энг эртаси {h}','Bugun, eng ertasi {h}','Сегодня, самое раннее {h}','Today, {h} at the earliest'],
e_early:['Бунга улгурмаймиз. Энг эртаси {h}','Bunga ulgurmaymiz. Eng ertasi {h}','К этому времени не успеем. Самое раннее {h}','We cannot make it by then. The earliest is {h}'],
e_late:['Бугунга энди улгурмаймиз','Bugunga endi ulgurmaymiz','Сегодня уже не успеем','It is too late for today'],
q_start:['Тайёрлашни қачон бошлаймиз?','Tayyorlashni qachon boshlaymiz?','Когда начать готовить?','When to start cooking?'],
start_h:['Буюртма {h} га. Ҳисоб бўйича {k} кг балиқ учун {n} керак','Buyurtma {h} ga. Hisob bo‘yicha {k} kg baliq uchun {n} kerak','Заказ к {h}. По расчёту на {k} кг рыбы нужно {n}','Order for {h}. By the settings {k} kg of fish take {n}'],
e_start:['{h} дан олдин бошлаш керак','{h} dan oldin boshlash kerak','Начать нужно раньше {h}','It has to start before {h}'],
start_in:['{h} да бошлаш, {n} қолди','{h} da boshlash, {n} qoldi','Начать в {h}, через {n}','Start at {h}, in {n}'],
due:['Тайёрлаш вақти келди','Tayyorlash vaqti keldi','Пора готовить','Time to cook'],
s_due:['Тайёрлаш вақти келди: {n}-буюртма, {h} га','Tayyorlash vaqti keldi: {n}-buyurtma, {h} ga','Пора готовить: заказ № {n}, к {h}','Time to cook: order No. {n}, for {h}'],
go:['Тайёрлашни бошлаш','Tayyorlashni boshlash','Начать готовить','Start cooking'],
s_go:['{n}-буюртма тайёрланмоқда','{n}-buyurtma tayyorlanmoqda','Заказ № {n} готовится','Order No. {n} is being cooked'],
q_go:['Режа бўйича {h} да бошланади. Ҳозир бошлаймизми?','Reja bo‘yicha {h} da boshlanadi. Hozir boshlaymizmi?','По плану начать в {h}. Начать сейчас?','The planned start is {h}. Start now?'],
yes_:['Ҳа','Ha','Да','Yes'],
set_go:['Бошлаш вақтини ўзгартириш','Boshlash vaqtini o‘zgartirish','Изменить время начала','Change the start time'],
s_plan:['№ {n} буюртмани бошлаш вақти белгиланди','№ {n} buyurtmani boshlash vaqti belgilandi','Время начала заказа № {n} указано','Start time of order No. {n} is set'],
now_h:['Ҳозир тайёрланади','Hozir tayyorlanadi','Готовить сейчас','To cook now'],
later_h:['Кейинроққа','Keyinroqqa','На потом','For later'],
hr:['соат','soat','ч','h'],
pot_t:['Қозонлар ва тайёрлаш вақти','Qozonlar va tayyorlash vaqti','Казаны и время готовки','Pots and cooking time'],
pot_n:['Қозонлар сони','Qozonlar soni','Сколько казанов','Number of pots'],
pot_kg:['Битта қозонга сиғади','Bitta qozonga sig‘adi','Входит в один казан','Fits in one pot'],
pot_min:['Бир солгани пишади','Bir solgani pishadi','Жарится один казан','One pot fries for'],
pot_prep:['Тозалаш, тайёргарлик','Tozalash, tayyorgarlik','Чистка и подготовка','Cleaning, preparation'],
pot_d:['Вақти айтилган буюртмани қачон бошлаш шу рақамлардан ҳисобланади.','Vaqti aytilgan buyurtmani qachon boshlash shu raqamlardan hisoblanadi.','По этим числам считается, когда начинать заказ ко времени.','These numbers decide when an order for a set time is started.'],
by_time:['Ёки аниқ вақтни кўрсатинг','Yoki aniq vaqtni ko‘rsating','Или укажите точное время','Or set an exact time'],
e_past:['Бу вақт ўтиб кетган','Bu vaqt o‘tib ketgan','Это время уже прошло','This time has already passed'],
mins:['дақ','daq','мин','min'],
set_rdy:['Тайёр бўлиш вақтини белгилаш','Tayyor bo‘lish vaqtini belgilash','Указать время готовности','Set the ready time'],
rdy_at:['Тахминан {h} да тайёр','Taxminan {h} da tayyor','Готов примерно в {h}','Ready at about {h}'],
rdy_in:['Тахминан {h} да тайёр, {n} дақиқадан кейин','Taxminan {h} da tayyor, {n} daqiqadan keyin','Готов примерно в {h}, через {n} мин','Ready at about {h}, in {n} min'],
s_rdy:['№ {n} буюртманинг тайёр бўлиш вақти белгиланди','№ {n} buyurtmaning tayyor bo‘lish vaqti belgilandi','Время готовности заказа № {n} указано','Ready time of order No. {n} is set'],
goods:['Маҳсулот','Mahsulot','Товар','Item'],
iname:['Номи','Nomi','Название','Name'],
nf:['Янги балиқ','Yangi baliq','Новая рыба','New fish'],
nx:['Янги қўшимча','Yangi qo‘shimcha','Новое дополнение','New extra'],
no_pr:['Нархи кўрсатилмаган','Narxi ko‘rsatilmagan','Цена не указана','No price set'],
s_item:['Қўшилди: {f}. Энди нархини киритинг','Qo‘shildi: {f}. Endi narxini kiriting','Добавлено: {f}. Теперь укажите цену','Added: {f}. Now set the price'],
s_idel:['Рўйхатдан ўчирилди: {f}','Ro‘yxatdan o‘chirildi: {f}','Удалено из списка: {f}','Removed from the list: {f}'],
csig_ask:['Буюртма қабул қилинганда ва тайёр бўлиш вақти ҳақида хабар келсин','Buyurtma qabul qilinganda va tayyor bo‘lish vaqti haqida xabar kelsin','Сообщить, когда заказ примут и к какому времени он будет готов','Tell me when the order is accepted and when it will be ready'],
csig_ok:['Хабарнома ёқилди, у илова ёпиқ бўлса ҳам келади','Xabarnoma yoqildi, u ilova yopiq bo‘lsa ham keladi','Уведомления включены, они придут и при закрытом приложении','Notifications are on, they arrive even when the app is closed'],
csig_old:['Қабул қилинганини билиш учун шу саҳифани очиб қўйинг ёки иловани телефонга ўрнатинг','Qabul qilinganini bilish uchun shu sahifani ochib qo‘ying yoki ilovani telefonga o‘rnating','Чтобы узнать о принятии заказа, не закрывайте страницу или установите приложение на телефон','To learn when the order is accepted, keep this page open or install the app on the phone'],
por:['1 порцияда, литр','1 porsiyada, litr','Литров в порции','Litres per portion'],
por_h:['Ҳар бир сотилган порция учун омбордан шунча литр айрилади.','Har bir sotilgan porsiya uchun ombordan shuncha litr ayriladi.','За каждую проданную порцию со склада спишется столько литров.','This many litres leave the stock with every portion sold.'],
kept:['Омборда нимада ҳисобланади','Omborda nimada hisoblanadi','В чём считать на складе','Counted in stock in'],
in_p:['Донада','Donada','В штуках','Pieces'],
in_l:['Литрда','Litrda','В литрах','Litres'],
sum:['сўм','so‘m','сум','soum'],
pcs:['дона','dona','шт','pcs'],
extra:['Қўшимча','Qo‘shimcha','Дополнительно','Extras'],
price_kg:['1 кг нархи','1 kg narxi','Цена за 1 кг','Price per kg'],
price_pc:['1 дона нархи','1 dona narxi','Цена за 1 шт','Price per piece'],
cost:['Таннархи','Tannarxi','Себестоимость','Cost price'],
cost_h:['Таннархни мижозлар кўрмайди. Кирим ёзилганда у ўзи ҳисобланади.','Tannarxni mijozlar ko‘rmaydi. Kirim yozilganda u o‘zi hisoblanadi.','Себестоимость клиенты не видят. При записи прихода она считается сама.','Customers do not see the cost price. It is calculated automatically when a delivery is recorded.'],
nopr:['Нархи кўрсатилмаган: {f}','Narxi ko‘rsatilmagan: {f}','Цена не указана: {f}','No price set: {f}'],
nocost:['Фойдани кўриш учун омборда таннархни киритинг: {f}','Foydani ko‘rish uchun omborda tannarxni kiriting: {f}','Чтобы видеть прибыль, укажите на складе себестоимость: {f}','To see the profit, enter the cost price in stock: {f}'],
e_cnt:['{f}: сонини киритинг','{f}: sonini kiriting','{f}: укажите количество','{f}: enter the quantity'],
e_price:['Нархлар янгиланди. Суммани текшириб, қайта юборинг','Narxlar yangilandi. Summani tekshirib, qayta yuboring','Цены обновились. Проверьте сумму и отправьте ещё раз','Prices have changed. Check the total and send again'],
cnt:['Сони','Soni','Количество','Quantity'],
r_rev:['Тушум','Tushum','Выручка','Revenue'],
r_prof:['Фойда','Foyda','Прибыль','Profit'],
rep:['Ҳисобот','Hisobot','Отчёт','Report'],
yest:['Кеча','Kecha','Вчера','Yesterday'],
d7:['7 кун','7 kun','7 дней','7 days'],
d30:['30 кун','30 kun','30 дней','30 days'],
r_n:['Берилган буюртмалар','Berilgan buyurtmalar','Выдано заказов','Orders handed over'],
r_app:['Мижоз иловасидан','Mijoz ilovasidan','Из приложения клиента','From the customer app'],
r_desk:['Кассада ёзилган','Kassada yozilgan','Записано на кассе','Taken at the cash desk'],
r_kg:['Жами балиқ','Jami baliq','Всего рыбы','Total fish'],
r_fish:['Балиқ турлари бўйича','Baliq turlari bo‘yicha','По видам рыбы','By fish'],
r_day:['Кунлар бўйича','Kunlar bo‘yicha','По дням','By day'],
r_ord:['буюртма: {n}','buyurtma: {n}','заказов: {n}','orders: {n}'],
r_no:['Бу даврда берилган буюртма йўқ','Bu davrda berilgan buyurtma yo‘q','За это время выданных заказов нет','No orders were handed over in this period'],
addf:['Қўшиш','Qo‘shish','Добавить','Add'],
lang:['Тил','Til','Язык','Language'],
ver:['Версия','Versiya','Версия','Version'],
upd:['Янгиланиш бор','Yangilanish bor','Есть обновление','Update available'],
updb:['Янгилаш','Yangilash','Обновить','Update'],
inst:['Телефонга ўрнатиш','Telefonga o‘rnatish','Установить на телефон','Install on phone'],
ios:['Ўрнатиш: «Улашиш» → «Бош экранга»','O‘rnatish: «Ulashish» → «Bosh ekranga»','Чтобы установить: «Поделиться» → «На экран „Домой“»','To install: Share → Add to Home Screen'],
sig:['Янги буюртма сигнали','Yangi buyurtma signali','Сигнал о новых заказах','New order alerts'],
sig_ask:['Илова ёпиқ бўлса ҳам янги буюртма ҳақида хабар келсин','Ilova yopiq bo‘lsa ham yangi buyurtma haqida xabar kelsin','Получать сигнал о новых заказах, даже когда приложение закрыто','Get new order alerts even when the app is closed'],
sig_on:['Ёқиш','Yoqish','Включить','Turn on'],
sig_ok:['Ёқилган. Илова ёпиқ бўлса ҳам хабар келади.','Yoqilgan. Ilova yopiq bo‘lsa ham xabar keladi.','Включён. Уведомления приходят и при закрытом приложении.','On. Alerts arrive even when the app is closed.'],
sig_no:['Хабарномалар тақиқланган. Телефон созламаларида шу илова учун хабарномаларга рухсат беринг.','Xabarnomalar taqiqlangan. Telefon sozlamalarida shu ilova uchun xabarnomalarga ruxsat bering.','Уведомления запрещены. Разрешите их для этого приложения в настройках телефона.','Notifications are blocked. Allow them for this app in the phone settings.'],
sig_old:['Сигнал учун иловани телефонга ўрнатинг ёки Chrome’да очинг.','Signal uchun ilovani telefonga o‘rnating yoki Chrome’da oching.','Чтобы получать сигнал, установите приложение на телефон или откройте его в Chrome.','To get alerts, install the app on the phone or open it in Chrome.'],
sig_err:['Сигнал ёқилмади. Интернетни текшириб, қайта уриниб кўринг','Signal yoqilmadi. Internetni tekshirib, qayta urinib ko‘ring','Сигнал не включился. Проверьте интернет и попробуйте ещё раз','Alerts were not turned on. Check the connection and try again'],
sig_test:['Сигнални текшириш','Signalni tekshirish','Проверить сигнал','Test the alert'],
sig_sent:['Ҳозир хабарнома келади','Hozir xabarnoma keladi','Сейчас придёт уведомление','A notification is on its way'],
less:['Камайтириш','Kamaytirish','Меньше','Less'],
more:['Кўпайтириш','Ko‘paytirish','Больше','More'],
pass:['Парол','Parol','Пароль','Password'],
enter:['Кириш','Kirish','Войти','Sign in'],
e_bad:['Парол нотўғри','Parol noto‘g‘ri','Неверный пароль','Wrong password'],
e_lock:['Кўп марта хато киритилди. 10 дақиқадан кейин уриниб кўринг','Ko‘p marta xato kiritildi. 10 daqiqadan keyin urinib ko‘ring','Слишком много ошибок. Попробуйте через 10 минут','Too many mistakes. Try again in 10 minutes'],
e_net:['Интернет йўқ. Қайта уриниб кўринг','Internet yo‘q. Qayta urinib ko‘ring','Нет связи. Попробуйте ещё раз','No connection. Try again'],
off:['Интернет йўқ. Ёзилган буюртмалар сақланади ва кейин ўзи юборилади.','Internet yo‘q. Yozilgan buyurtmalar saqlanadi va keyin o‘zi yuboriladi.','Нет связи. Записанные заказы сохранятся и отправятся сами.','No connection. Saved orders will be sent automatically.'],
chp:['Паролни алмаштириш','Parolni almashtirish','Сменить пароль','Change password'],
oldp:['Ҳозирги парол','Hozirgi parol','Текущий пароль','Current password'],
newp:['Янги парол (камида 6 белги)','Yangi parol (kamida 6 belgi)','Новый пароль (не короче 6 знаков)','New password (6 characters or more)'],
e_short:['Янги парол камида 6 белги бўлсин','Yangi parol kamida 6 belgi bo‘lsin','Новый пароль должен быть не короче 6 знаков','The new password needs 6 characters or more'],
s_pass:['Парол алмаштирилди','Parol almashtirildi','Пароль изменён','Password changed'],
tel:['Ошхона телефони (мижозларга кўринади)','Oshxona telefoni (mijozlarga ko‘rinadi)','Телефон столовой (виден клиентам)','Canteen phone (shown to customers)'],
s_tel:['Ошхона телефони сақланди','Oshxona telefoni saqlandi','Телефон столовой сохранён','Canteen phone saved'],
link:['Мижозлар учун илова','Mijozlar uchun ilova','Приложение для клиентов','Customer app'],
copy:['Ҳаволани нусхалаш','Havolani nusxalash','Скопировать ссылку','Copy link'],
s_copy:['Ҳавола нусхаланди','Havola nusxalandi','Ссылка скопирована','Link copied'],
order:['Буюртма бериш','Buyurtma berish','Заказать','Order'],
mine:['Буюртмаларим','Buyurtmalarim','Мои заказы','My orders'],
myphone:['Телефон рақамингиз','Telefon raqamingiz','Ваш номер телефона','Your phone number'],
myname:['Исмингиз','Ismingiz','Ваше имя','Your name'],
take:['Олиб кетиш ёки етказиб бериш','Olib ketish yoki yetkazib berish','С собой или доставка','Takeaway or delivery'],
how:['Қандай олинади','Qanday olinadi','Как получить','How to get it'],
self_:['Олиб кетиш','Olib ketish','С собой','Takeaway'],
dlv:['Етказиб бериш','Yetkazib berish','Доставка','Delivery'],
addr:['Манзил','Manzil','Адрес','Address'],
addr_p:['Кўча, уй, мўлжал','Ko‘cha, uy, mo‘ljal','Улица, дом, ориентир','Street, house, landmark'],
addr_d:['Манзил ёки харита ҳаволаси','Manzil yoki xarita havolasi','Адрес или ссылка на карту','Address or map link'],
here:['Мен турган жойни юбориш','Men turgan joyni yuborish','Отправить моё местоположение','Send my location'],
here_o:['Жойни белгилаш: мен ошхонадаман','Joyni belgilash: men oshxonadaman','Отметить место: я сейчас в столовой','Mark the place: I am at the canteen now'],
pick:['Харитада белгилаш','Xaritada belgilash','Отметить на карте','Mark on the map'],
pm_h:['Харитани суринг: белги керакли жойда турсин','Xaritani suring: belgi kerakli joyda tursin','Двигайте карту, чтобы метка встала на нужное место','Move the map so that the pin is on the right place'],
pm_z:['Аниқроқ белгилаш учун харитани яқинлаштиринг','Aniqroq belgilash uchun xaritani yaqinlashtiring','Приблизьте карту, чтобы поставить метку точнее','Zoom in to place the pin more precisely'],
pm_ok:['Шу жойни белгилаш','Shu joyni belgilash','Отметить это место','Mark this place'],
pm_me:['Мен турган жой','Men turgan joy','Где я сейчас','Where I am now'],
pm_sat:['Сунъий йўлдош','Sun’iy yo‘ldosh','Спутник','Satellite'],
pm_map:['Схема','Sxema','Схема','Map'],
z_in:['Яқинлаштириш','Yaqinlashtirish','Приблизить','Zoom in'],
z_out:['Узоқлаштириш','Uzoqlashtirish','Отдалить','Zoom out'],
geo_w:['Жой аниқланмоқда…','Joy aniqlanmoqda…','Определяем место…','Finding the place…'],
geo_ok:['Жой харитада белгиланди','Joy xaritada belgilandi','Место отмечено на карте','Place marked on the map'],
geo_del:['Белгини ўчириш','Belgini o‘chirish','Убрать отметку','Remove the mark'],
dlv_h:['Етказиб бериш ва унинг нархини ошхона телефон орқали тасдиқлайди','Yetkazib berish va uning narxini oshxona telefon orqali tasdiqlaydi','Доставку и её цену столовая подтвердит по телефону','The canteen will confirm delivery and its price by phone'],
e_addr:['Етказиш жойини харитада белгиланг','Yetkazish joyini xaritada belgilang','Отметьте на карте, куда доставить','Mark the delivery place on the map'],
e_geo:['Жойни аниқлаб бўлмади. Телефонда жойлашувга рухсат беринг ёки жойни харитада белгиланг','Joyni aniqlab bo‘lmadi. Telefonda joylashuvga ruxsat bering yoki joyni xaritada belgilang','Не удалось определить место. Разрешите доступ к местоположению или отметьте место на карте','Could not find the place. Allow location access or mark the place on the map'],
place:['Бизни қандай топиш мумкин','Bizni qanday topish mumkin','Как нас найти','How to find us'],
on_map:['Харитада очиш','Xaritada ochish','Открыть на карте','Open on the map'],
q_map:['Йўлни қайси харитада очамиз?','Yo‘lni qaysi xaritada ochamiz?','В какой карте открыть маршрут?','Which map should show the route?'],
loc:['Ошхона манзили (мижозларга кўринади)','Oshxona manzili (mijozlarga ko‘rinadi)','Где находится столовая (видно клиентам)','Where the canteen is (shown to customers)'],
loc_0:['Ҳали белгиланмаган: мижозлар йўлни кўрмайди','Hali belgilanmagan: mijozlar yo‘lni ko‘rmaydi','Пока не отмечено: клиенты не видят маршрут','Not marked yet: customers do not see the route'],
s_loc:['Ошхона манзили сақланди','Oshxona manzili saqlandi','Место столовой сохранено','Canteen place saved'],
sending:['Юборилмоқда…','Yuborilmoqda…','Отправляем…','Sending…'],
sent:['{n}-буюртма юборилди','{n}-buyurtma yuborildi','Заказ № {n} отправлен','Order No. {n} sent'],
st_new:['Юборилди, тасдиқ кутилмоқда','Yuborildi, tasdiq kutilmoqda','Отправлен, ждёт подтверждения','Sent, awaiting confirmation'],
st_open:['Қабул қилинди','Qabul qilindi','Принят','Accepted'],
st_done:['Берилди','Berildi','Выдан','Handed over'],
st_del:['Бекор қилинди','Bekor qilindi','Отменён','Cancelled'],
n_open:['{n}-буюртмангиз қабул қилинди','{n}-buyurtmangiz qabul qilindi','Ваш заказ № {n} принят','Your order No. {n} is accepted'],
n_done:['{n}-буюртмангиз берилди','{n}-buyurtmangiz berildi','Ваш заказ № {n} выдан','Your order No. {n} was handed over'],
n_del:['{n}-буюртмангиз бекор қилинди','{n}-buyurtmangiz bekor qilindi','Ваш заказ № {n} отменён','Your order No. {n} was cancelled'],
ccl:['Буюртмани бекор қилиш','Buyurtmani bekor qilish','Отменить заказ','Cancel order'],
q_ccl:['{n}-буюртма бекор қилинсинми?','{n}-buyurtma bekor qilinsinmi?','Отменить заказ № {n}?','Cancel order No. {n}?'],
late:['Буюртма аллақачон қабул қилинган. Бекор қилиш учун қўнғироқ қилинг','Buyurtma allaqachon qabul qilingan. Bekor qilish uchun qo‘ng‘iroq qiling','Заказ уже приняли. Чтобы отменить, позвоните','The order is already accepted. Please call to cancel'],
call:['Қўнғироқ қилиш','Qo‘ng‘iroq qilish','Позвонить','Call'],
none_m:['Сизда ҳали буюртма йўқ','Sizda hali buyurtma yo‘q','У вас пока нет заказов','You have no orders yet'],
e_many:['Бу рақамдан 3 та буюртма тасдиқ кутмоқда','Bu raqamdan 3 ta buyurtma tasdiq kutmoqda','С этого номера уже 3 заказа ждут подтверждения','3 orders from this number are awaiting confirmation'],
e_busy:['Ҳозир буюртмалар жуда кўп. Бироздан кейин уриниб кўринг','Hozir buyurtmalar juda ko‘p. Birozdan keyin urinib ko‘ring','Сейчас слишком много заказов. Попробуйте чуть позже','Too many orders right now. Try a little later'],
e_off:['Танланган балиқ ҳозир йўқ. Рўйхат янгиланди','Tanlangan baliq hozir yo‘q. Ro‘yxat yangilandi','Этой рыбы сейчас нет. Список обновлён','That fish is not available now. The list is updated'],
load:['Юкланмоқда…','Yuklanmoqda…','Загрузка…','Loading…']};

/* S (saved state: lang, fish, ...), D (order being written), ask (question dialog) and render() live in each app. */
let D=null,ask=null,langOpen=false,waiting=null,installEv=null,reloading=false,audio=null;
const $=s=>document.querySelector(s);
const li=()=>LANGS.findIndex(l=>l[0]===S.lang);
const t=(k,a={})=>T[k][li()].replace(/\{(\w)\}/g,(_,x)=>a[x]);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const fish=id=>S.fish.find(f=>f.id===id);
const names=f=>typeof f.n==='string'?[f.n,f.n,f.n,f.n]:[...f.n]; // one name per language
const fname=f=>f?(typeof f.n==='string'?f.n:f.n[li()]):'—';
const fkg=n=>{const s=String(Math.round(n*1000)/1000);return S.lang==='en'?s:s.replace('.',',')};
const fm=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g,'\u00a0')+'\u00a0'+t('sum');
/* Extras (sauce, bread) have x:1 and are counted in pieces; a line keeps the price it was ordered at. */
const isX=id=>!!(fish(id)||{}).x;
/* every item has its own colour on the side */
const HUE=['#2a8c9c','#3f6fb5','#d9822b','#c2554d','#7a5bb0','#3f9160','#b58a1e','#5c7480'];
const col=id=>`style="--c:${HUE[Math.max(0,S.fish.findIndex(f=>f.id===id))%HUE.length]}"`;
const unit=id=>t(isX(id)?'pcs':'kg');
/* What is left in sold units; null when the item is not tracked yet. The customer sees it only when it is low. */
const stk=id=>(S.stock||{})[id]||null;
const leftTxt=f=>{const s=stk(f.id);return!s?'':s.n<=0?t('out'):S.tok||s.s?t('left',{n:fkg(s.n)+' '+unit(f.id)}):''};
const price=(l,k='p')=>l[k]??(fish(l.f)||{})[k]??null;
const cost1=(l,kg)=>price(l)===null?null:Math.round(price(l)*kg);
const total=ls=>{let sum=0;const no=[];for(const l of ls){const s=cost1(l,l.kg);if(s===null)no.push(fname(fish(l.f)));else sum+=s}return{sum,no}};
const priceOf=f=>typeof f.p==='number'?fm(f.p)+' / '+t(f.x?'pcs':'kg'):'';
const toKg=s=>{s=String(s).trim().replace(',','.');const n=/^(\d+\.?\d*|\.\d+)$/.test(s)?Math.round(+s*1000)/1000:0;return n>0&&n<1000?n:0};
/* o.rdy: when the order should be ready; the text counts down by itself */
const rdyTxt=r=>{const n=Math.round((r-Date.now())/6e4);return t(n>0&&n<=90?'rdy_in':'rdy_at',{h:hm(r),n})};
const rdyShort=r=>{const n=Math.round((r-Date.now())/6e4);return hm(r)+(n>0&&n<=90?` · ${n} ${t('mins')}`:'')};
setInterval(()=>document.querySelectorAll('[data-r]').forEach(e=>{e.textContent=(e.dataset.short?rdyShort:rdyTxt)(+e.dataset.r)}),1e4);
/* Cooking time: all pots fry together, what does not fit waits for the next load. */
const pot=()=>S.pot||{n:2,kg:2.5,min:20,prep:15};
const fishKg=ls=>ls.reduce((s,l)=>s+(isX(l.f)?0:l.kg),0);
const potMin=kg=>{const p=pot();return Math.round(p.prep+Math.ceil(kg/(p.n*p.kg)-1e-9)*p.min)};
const dur=n=>{n=Math.max(1,Math.round(n));const h=Math.floor(n/60),m=n%60;return[h?h+' '+t('hr'):'',m?m+' '+t('mins'):''].filter(Boolean).join(' ')};
const two=n=>String(n).padStart(2,'0');
const dkey=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())};
const hm=ms=>{const d=new Date(ms);return two(d.getHours())+':'+two(d.getMinutes())};
const dm=ms=>{const d=new Date(ms);return two(d.getDate())+'.'+two(d.getMonth()+1)};
const fph=d=>[d.slice(0,2),d.slice(2,5),d.slice(5,7),d.slice(7,9),d.slice(9)].filter(Boolean).join(' ');
const digits=p=>(p||'').replace(/\D/g,'').slice(3);
const full=d=>d?'+998 '+fph(d):'';
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),b=>(b%36).toString(36)).join('');
const ic={grip:'<path d="M5 9h14M5 15h14"/>',cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',me:'<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/>',clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',pin:'<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',go:'<path d="M9 6l6 6-6 6"/>',set:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',back:'<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/>',pen:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>',del:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg>`;

const SB='https://tzxflegbfqqdbzdnhbnz.supabase.co/rest/v1/rpc/';
const SK='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR6eGZsZWdiZnFxZGJ6ZG5oYm56Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUwNTI3MDgsImV4cCI6MjEwMDYyODcwOH0.Ln_Sh3JsdVrOapGxJ-BdzmagMJg7I53riyHrAxCDhcw'; // public key by design; access is checked inside the functions
async function rpc(fn,args){const c=new AbortController(),h=setTimeout(()=>c.abort(),15000);
  try{const r=await fetch(SB+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:SK,Authorization:'Bearer '+SK},body:JSON.stringify(args),signal:c.signal});
    if(!r.ok)throw Error(fn+' '+r.status);return await r.json()}finally{clearTimeout(h)}}

function toast(m,bad){const d=document.createElement('div');d.textContent=m;if(bad)d.className='bad';$('#toasts').replaceChildren(d);setTimeout(()=>d.remove(),4000)}
function beep(){try{navigator.vibrate&&navigator.vibrate([200,100,200]);if(!audio)return;
  [0,.25].forEach(s=>{const o=audio.createOscillator(),g=audio.createGain(),a=audio.currentTime+s;o.frequency.value=880;g.gain.setValueAtTime(.4,a);g.gain.exponentialRampToValueAtTime(.001,a+.22);o.connect(g).connect(audio.destination);o.start(a);o.stop(a+.23)})}catch(e){}}
/* browsers allow sound only after the first touch */
addEventListener('pointerdown',()=>{try{audio=audio||new AudioContext();if(audio.state==='suspended')audio.resume()}catch(e){}});

const linesHTML=ls=>{const{sum,no}=total(ls),pr=no.length<ls.length;return ls.map(l=>{const s=cost1(l,l.kg);return`<div class="fish${isX(l.f)?' x':''}"><span>${esc(fname(fish(l.f)))}</span><span>${fkg(l.kg)} ${unit(l.f)}</span>${pr?`<small>${s===null?'—':fm(s)}</small>`:''}</div>`}).join('')+
  (pr?`<div class="sum"><span>${t('total')}</span><b>${fm(sum)}</b></div>${no.length?`<p class="nopr">${esc(t('nopr',{f:no.join(', ')}))}</p>`:''}`:'')};
/* A place: {a: address text, lat, lng}. Links and coordinates pasted into the text become a point. */
const URLRE=/https?:\/\/\S+/i;
function toPlace(p){if(!p)return null;let a=p.a.trim(),{lat,lng}=p;const u=(a.match(URLRE)||[''])[0];let s=u||a;try{s=decodeURIComponent(s)}catch(e){}
  // in Uzbekistan latitude is 37-46 and longitude 55-74, so the order of the two numbers does not matter
  const place=/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(s),m=place||[...s.matchAll(/(\d{2}\.\d{2,})\s*[,; ]\s*(\d{2}\.\d{2,})/g)].pop();
  if(m){const[x,y]=[+m[1],+m[2]].sort((x,y)=>x-y);if(x>=37&&x<=46&&y>=55&&y<=74){lat=x;lng=y;a=a.replace(u||m[0],'').trim()}}
  return{a,...(typeof lat==='number'?{lat,lng}:{})}}
const hasMap=p=>!!p&&(typeof p.lat==='number'||URLRE.test(p.a));
const addrTxt=p=>p.a.replace(URLRE,'').trim();
const placeBtn=(p,title)=>{const b=`${svg('pin')}<span>${title}<b>${esc(addrTxt(p)||(hasMap(p)?t('on_map'):'—'))}</b></span>`;
  return hasMap(p)?`<button class="callb pin" data-a="map" data-v="${esc(JSON.stringify(p))}">${b}${svg('go')}</button>`:`<div class="callb pin">${b}</div>`};
let geoBusy=false;
async function whereAmI(){if(geoBusy)return null;geoBusy=true;render();
  try{const p=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:20000,maximumAge:0}));
    return{lat:Math.round(p.coords.latitude*1e6)/1e6,lng:Math.round(p.coords.longitude*1e6)/1e6}}
  catch(e){toast(t('e_geo'),1);return null}finally{geoBusy=false;render()}}
/* Full-screen map: the pin stays in the middle and the map moves under it. Lives outside #app, so redrawing does not touch it. */
const LIB=new URL('lib/',document.currentScript.src).href;
let PM=null,libP=null;
const loadMap=()=>libP=libP||new Promise((ok,no)=>{const c=document.createElement('link'),s=document.createElement('script');c.rel='stylesheet';c.href=LIB+'leaflet.css';s.src=LIB+'leaflet.js';
  let n=2;c.onload=s.onload=()=>--n||ok();c.onerror=s.onerror=()=>{libP=null;c.remove();s.remove();no(Error('map'))};document.head.append(c,s)});
async function pickPlace(from){if(PM)return null;const pm=PM={res:null},el=pm.el=document.createElement('div');el.className='sheet pm';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.innerHTML=`<header><div class="in"><h1>${t('pick')}</h1><button data-a="pmx" aria-label="${t('close')}">${svg('x')}</button></div></header>
  <div class="pmw"><div class="pmm"></div><svg class="pmp" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 23s8-7.500 8-13.500a8 8 0 0 0-16 0C4 15.500 12 23 12 23z"/><circle cx="12" cy="9.500" r="3"/></svg>
  <button class="btn pms" data-a="pmsat">${t('pm_sat')}</button><div class="pmb"><button class="btn ic" data-a="pmz" data-v="1" aria-label="${t('z_in')}">+</button><button class="btn ic" data-a="pmz" data-v="-1" aria-label="${t('z_out')}">−</button><button class="btn ic" data-a="pmme" aria-label="${t('pm_me')}">${svg('me')}</button></div></div>
  <div class="save"><div class="in"><p class="total"></p><button class="btn pri full" data-a="pmok" disabled>${t('pm_ok')}</button></div></div>`.replace(/\.500/g,'.5');
  document.body.append(el);$('#app').inert=true;history.pushState('map','');
  const done=new Promise(r=>pm.done=r);
  loadMap().then(()=>{if(PM!==pm)return;
    const m=pm.map=L.map(el.querySelector('.pmm'),{zoomControl:false,minZoom:5,maxZoom:19,maxBounds:[[36,54],[47,75]]}),esri='https://server.arcgisonline.com/ArcGIS/rest/services/';
    m.attributionControl.setPrefix(false);
    pm.lay=[L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}),
      L.layerGroup([L.tileLayer(esri+'World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:18,attribution:'© Esri'}),L.tileLayer(esri+'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19})])];
    let told=false;[pm.lay[0],pm.lay[1].getLayers()[0]].forEach(l=>l.on('tileerror',()=>{if(!told){told=true;toast(t('e_net'),1)}}));
    const see=()=>{const ok=m.getZoom()>=15;el.querySelector('.total').textContent=t(ok?'pm_h':'pm_z');el.querySelector('[data-a=pmok]').disabled=!ok};
    m.on('zoomend',see).on('click',e=>m.panTo(e.latlng));
    if(from)m.setView([from.lat,from.lng],17);else m.setView([41.4,64.5],5);
    pm.lay[0].addTo(m);see();if(!from)A.pmme()},()=>{if(PM===pm){toast(t('e_net'),1);history.back()}});
  return done}
/* Every way of closing the map (buttons, Escape, the phone's Back) ends here. */
addEventListener('popstate',e=>{if(!PM)return;e.stopImmediatePropagation();const pm=PM;PM=null;if(pm.map)pm.map.remove();pm.el.remove();$('#app').inert=false;pm.done(pm.res)});
addEventListener('keydown',e=>{if(PM&&e.key==='Escape'){e.stopImmediatePropagation();history.back()}},true);
const updHTML=()=>waiting?`<div class="upd"><span>${t('upd')}</span><button class="btn pri" data-a="upd">${t('updb')}</button></div>`:'';
const standalone=matchMedia('(display-mode:standalone)').matches||navigator.standalone;
const instHTML=()=>standalone?'':installEv?`<button class="btn full mt" data-a="inst">${t('inst')}</button>`:/iPhone|iPad/.test(navigator.userAgent)?`<p class="ver">${t('ios')}</p>`:'';
const langsHTML=()=>`<div class="langs">${LANGS.map(([c,n])=>`<button class="${S.lang===c?'on':''}" data-a="lang" data-v="${c}">${n}</button>`).join('')}</div>`;
const langBtn=()=>`<button class="lb" data-a="langs" aria-label="${t('lang')}">${LANGS[li()][2]}</button>`;
const dlgHTML=()=>langOpen?`<div class="dlg" role="dialog" aria-modal="true"><div>${langsHTML()}<button class="btn full" data-a="langs">${t('close')}</button></div></div>`
  :ask&&ask.map?`<div class="dlg" role="dialog" aria-modal="true"><div><p>${t('q_map')}</p><div class="two mb"><a class="btn pri" target="_blank" rel="noopener" href="https://yandex.uz/maps/?rtext=~${ask.map.lat},${ask.map.lng}&rtt=auto">Yandex</a><a class="btn pri" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${ask.map.lat},${ask.map.lng}">Google</a></div><button class="btn full" data-a="no">${t('close')}</button></div></div>`
  :ask&&ask.at?`<div class="dlg" role="dialog" aria-modal="true"><div><p>${esc(ask.m)}</p>${ask.sub?`<p class="total">${ask.sub}</p>`:''}${ask.mins?`<div class="mins">${[10,15,20,25,30,40,50,60,90].map(n=>`<button data-a="mins" data-v="${n}">${n} ${t('mins')}</button>`).join('')}</div>
    <h2>${t('by_time')}</h2>`:''}<div class="step"><button class="btn ic" data-a="atstep" data-v="-10" aria-label="${t('less')}">−</button><div class="whls">${[[24,'hrs'],[60,'mnts']].map(([n,k])=>`<div class="whl" tabindex="0" role="spinbutton" aria-label="${t(k)}" aria-valuemin="0" aria-valuemax="${n-1}">${Array.from({length:n},(_,i)=>`<i data-a="whl" data-v="${i}">${two(i)}</i>`).join('')}</div>`).join('<b>:</b>')}</div><button class="btn ic" data-a="atstep" data-v="10" aria-label="${t('more')}">+</button></div>
    <div class="acts"><button class="btn" data-a="no">${t('close')}</button><button class="btn pri" data-a="atok">${t('save')}</button></div></div></div>`
  :ask?`<div class="dlg" role="alertdialog" aria-modal="true"><div><p>${esc(ask.m)}</p><div class="acts"><button class="btn" data-a="no">${t('no_')}</button><button class="btn ${ask.ok?'pri':'bad'}" data-a="yes">${ask.b}</button></div></div></div>`:'';

/* Order form: fish, weight, phone, name */
const kinds=x=>S.fish.filter(f=>!f.u&&!!f.x===x&&(!f.off||D.lines.some(l=>l.f===f.id))).map(f=>{const on=D.lines.some(l=>l.f===f.id),pr=priceOf(f),lf=leftTxt(f),s=stk(f.id);return`<button class="${on?'on':''}" ${col(f.id)} aria-pressed="${on}" data-a="pick" data-v="${esc(f.id)}" ${!S.tok&&!on&&s&&s.n<=0?'disabled':''}>${esc(fname(f))}${pr?`<small>${pr}</small>`:''}${lf?`<small class="${s.s?'lowt':''}">${lf}</small>`:''}</button>`}).join('');
const qty=l=>{const n=toKg(l.kg);return isX(l.f)&&n%1?0:n};
const lineSum=l=>{const s=cost1(l,qty(l));return s===null?'':fm(s)};
const btnSum=()=>{const r=total(D.lines.map(l=>({...l,kg:qty(l)})));return r.sum&&!r.no.length?' · '+fm(r.sum):''};
const reSum=()=>{document.querySelectorAll('[data-s]').forEach(e=>{e.textContent=lineSum(D.lines[e.dataset.s])});const b=$('[data-sum]');if(b)b.textContent=btnSum();if(A.reBox)A.reBox()};
const wlines=x=>D.lines.map((l,i)=>{if(isX(l.f)!==x)return'';const d=x?1:.5,n=t(x?'cnt':'weight');return`<div class="wline" ${col(l.f)}><div class="wtop"><b>${esc(fname(fish(l.f)))}</b><span data-s="${i}">${lineSum(l)}</span></div><div class="step"><button class="btn ic" data-a="step" data-v="${i}" data-d="-${d}" aria-label="${t('less')}">−</button><div class="field"><input data-i="kg" data-v="${i}" inputmode="${x?'numeric':'decimal'}" autocomplete="off" maxlength="7" value="${esc(l.kg)}" aria-label="${n}"><span>${unit(l.f)}</span></div><button class="btn ic" data-a="step" data-v="${i}" data-d="${d}" aria-label="${t('more')}">+</button></div></div>`}).join('');
const hasFish=()=>D.lines.some(l=>!isX(l.f));
const formBody=(ph,nm,xLater,more='')=>`<h2>${t('kind')}</h2><div class="kinds">${kinds(false)}</div>
  ${hasFish()?`<h2>${t('weight')}</h2>`:''}${wlines(false)}
  ${(hasFish()||!xLater)&&kinds(true)?`<h2>${t('extra')}</h2><div class="kinds">${kinds(true)}</div>${wlines(true)}`:''}${more}
  <section class="card mt2"><label for="ph">${t(ph)}</label><div class="field" id="phf"><span>+998</span><input id="ph" data-i="phone" type="tel" inputmode="numeric" autocomplete="off" placeholder="99 999 99 99" value="${fph(D.phone)}"></div><p class="err-t" id="phe" hidden>${t('e_ph')}</p>
  <label for="nm">${t(nm)} <small>${t('opt')}</small></label><div class="field"><input id="nm" data-i="name" autocomplete="off" autocapitalize="words" maxlength="60" value="${esc(D.name)}"></div></section>${dlvHTML()}${whenHTML()}`;
const dlvHTML=()=>`<section class="card mt2" style="--c:${HUE[4]}"><h2>${t('how')}</h2><div class="per two">${['self_','dlv'].map(k=>`<button class="${(k==='dlv')===!!D.dlv?'on':''}" aria-pressed="${(k==='dlv')===!!D.dlv}" data-a="dlv" data-v="${k==='dlv'?1:''}">${t(k)}</button>`).join('')}</div>
  ${D.dlv?`${S.tok?`<label for="ad">${t('addr_d')}</label><div class="field"><input id="ad" data-i="addr" autocomplete="off" maxlength="300" placeholder="${t('addr_p')}" value="${esc(D.dlv.a)}"></div>`:''}
  ${typeof D.dlv.lat==='number'?`<div class="mark"><button class="btn full geo" data-a="pick_at">${svg('pin')}${t('geo_ok')}</button><button class="btn ic" data-a="geodel" aria-label="${t('geo_del')}">${svg('x')}</button></div>`:`<button class="btn full mt geo" data-a="pick_at">${svg('pin')}${t('pick')}</button>${S.tok?'':`<button class="btn full mt geo" data-a="geo" ${geoBusy?'disabled':''}>${svg('me')}${t(geoBusy?'geo_w':'here')}</button>`}`}${S.tok?'':`<p class="total">${t('dlv_h')}</p>`}`:''}</section>`;
/* D.want: the time (today) the customer needs the order at, or null for as soon as possible */
const early=()=>Math.ceil((Date.now()+potMin(fishKg(D.lines.map(l=>({f:l.f,kg:qty(l)}))))*6e4)/3e5)*3e5;
const isToday=ms=>dkey(ms)===dkey(Date.now());
const whenHTML=()=>`<section class="card mt2" style="--c:${HUE[2]}"><h2>${t('when_')}</h2><div class="per two"><button class="${D.want?'':'on'}" aria-pressed="${!D.want}" data-a="want" data-v="">${t('asap')}</button><button class="${D.want?'on':''}" aria-pressed="${!!D.want}" data-a="want" data-v="1">${D.want?svg('clock')+t('by_h',{h:hm(D.want)}):t('at_time')}</button></div></section>`;
function askWant(){const e=early(),n=Date.now();if(!isToday(e))return toast(t('e_late'),1);
  const at=D.want>n?D.want:Math.max(e,Math.ceil((n+72e5)/18e5)*18e5);
  ask={m:t('q_want'),sub:t('early',{h:hm(e)}),at:hm(isToday(at)?at:e),chk:x=>S.tok?(x<=Date.now()||!isToday(x)?t('e_past'):''):x<early()||!isToday(x)?t('e_early',{h:hm(early())}):'',f:x=>{D.want=x;render()}};render()}
/* Time wheels: ask.at holds the time, the wheels show it and change it while scrolling. */
const wheels=()=>{if(!ask||!ask.at)return;const v=ask.at.split(':');document.querySelectorAll('.whl').forEach((w,i)=>{w.scrollTop=v[i]*w.firstChild.offsetHeight;whlOn(w,+v[i])})};
const whlOn=(w,n)=>{const o=w.querySelector('.on');if(o)o.className='';w.children[n].className='on';w.setAttribute('aria-valuenow',n)};
document.addEventListener('scroll',e=>{const w=e.target;if(!ask||!ask.at||!w.classList||!w.classList.contains('whl'))return;
  const n=Math.max(0,Math.min(w.children.length-1,Math.round(w.scrollTop/w.firstChild.offsetHeight)));whlOn(w,n);
  ask.at=[...document.querySelectorAll('.whl')].map(x=>two(+x.getAttribute('aria-valuenow'))).join(':')},true);
const toMin=s=>{const m=/^(\d{1,2}):(\d\d)$/.exec(s);return m&&m[1]<24&&m[2]<60?m[1]*60+ +m[2]:null};
/* A time of today; just after midnight it is the next day. */
function atTime(s){const m=toMin(s),d=new Date();if(m===null)return null;d.setHours(0,m,0,0);
  if(d.getTime()<Date.now()-432e5)d.setDate(d.getDate()+1);return d.getTime()}
const phBad=()=>!!D.phone&&D.phone.length!==9;
function phMark(force){const b=D.bad=force||phBad();$('#phe').hidden=!b;$('#phf').classList.toggle('err',b)}
/* Returns the checked order, or null after showing what is wrong. */
function checkForm(needPhone){
  if(!D.lines.length){toast(t('e_fish'),1);return null}
  for(const[i,l]of D.lines.entries())if(!qty(l)){toast(t(isX(l.f)?'e_cnt':'e_kg',{f:fname(fish(l.f))}),1);$(`[data-i=kg][data-v="${i}"]`).focus();return null}
  if(needPhone)for(const[i,l]of D.lines.entries()){const s=stk(l.f);if(s&&qty(l)>s.n){toast(s.n<=0?fname(fish(l.f))+': '+t('out').toLowerCase():t('e_left',{f:fname(fish(l.f)),n:fkg(s.n)+' '+unit(l.f)}),1);$(`[data-i=kg][data-v="${i}"]`).focus();return null}}
  if(phBad()||needPhone&&!D.phone){phMark(true);$('#ph').focus();toast(t('e_ph'),1);return null}
  const dlv=toPlace(D.dlv);if(needPhone&&dlv&&!dlv.a&&!hasMap(dlv)){$('[data-a=pick_at]').scrollIntoView({block:'center'});toast(t('e_addr'),1);return null}
  if(needPhone&&D.want&&D.want<early()-6e5){toast(t(isToday(early())?'e_early':'e_late',{h:hm(early())}),1);return null}
  return{dlv,want:D.want||null,lines:D.lines.map(l=>({f:l.f,kg:qty(l),p:price(l),...(price(l,'c')===null?{}:{c:price(l,'c')}),...(price(l,'v')===null?{}:{v:price(l,'v')})})),phone:full(D.phone),name:cap(D.name.trim())}}

/* Keep "99 999 99 99" while typing or pasting; returns the digits. */
function phoneInput(el){let n=el.value.slice(0,el.selectionStart).replace(/\D/g,'').length,d=el.value.replace(/\D/g,''),p=0;
  if(d.length>9&&d.startsWith('998')){d=d.slice(3);n-=3}
  d=d.slice(0,12);el.value=fph(d);while(n>0&&p<el.value.length)if(/\d/.test(el.value[p++]))n--;el.setSelectionRange(p,p);return d}

const A={
 want:v=>{if(v)return askWant();D.want=null;render()},
 atstep:v=>{const m=toMin(ask.at),x=(Math.round((m+ +v)/10)*10+1440)%1440;ask.at=two(Math.floor(x/60))+':'+two(x%60);wheels()},
 whl:(v,e)=>{const w=e.parentNode;w.scrollTop=v*e.offsetHeight},
 atok:()=>{const at=atTime(ask.at),bad=ask.chk?ask.chk(at):at<=Date.now()?t('e_past'):'';if(bad)return toast(bad,1);const f=ask.f;ask=null;f(at)},
 pick:v=>{const i=D.lines.findIndex(l=>l.f===v);if(i<0)D.lines.push({f:v,kg:'1'});else D.lines.splice(i,1);if(A.picked)A.picked();render()},
 step:(v,e)=>{const l=D.lines[v],x=isX(l.f),n=toKg(l.kg)+ +e.dataset.d;l.kg=fkg(Math.min(999,Math.max(x?1:.5,x?Math.round(n):n)));$(`[data-i=kg][data-v="${v}"]`).value=l.kg;reSum()},
 dlv:v=>{D.dlv=v?D.dlv||{a:''}:null;render()},geodel:()=>{delete D.dlv.lat;delete D.dlv.lng;render()},
 geo:async()=>{const d=D,p=await whereAmI();if(p&&d.dlv){Object.assign(d.dlv,p);render()}},
 pick_at:async()=>{const d=D,p=await pickPlace(typeof d.dlv.lat==='number'?d.dlv:hasMap(S.loc)&&S.loc.lat?S.loc:null);if(p&&d.dlv){Object.assign(d.dlv,p);render()}},
 pmx:()=>history.back(),pmz:v=>PM.map&&PM.map.setZoom(PM.map.getZoom()+ +v),
 pmok:()=>{const c=PM.map.getCenter(),r=x=>Math.round(x*1e6)/1e6;PM.res={lat:r(c.lat),lng:r(c.lng)};history.back()},
 pmme:async()=>{const pm=PM,p=await whereAmI();if(p&&PM===pm&&pm.map)pm.map.setView([p.lat,p.lng],17)},
 pmsat:(v,b)=>{const pm=PM;if(!pm.map)return;pm.sat=!pm.sat;pm.lay[pm.sat?0:1].remove();pm.lay[pm.sat?1:0].addTo(pm.map);b.textContent=t(pm.sat?'pm_map':'pm_sat')},
 map:v=>{const p=JSON.parse(v);if(typeof p.lat==='number'){ask={map:p};render()}else open(p.a.match(URLRE)[0],'_blank','noopener')},
 mins:v=>{const f=ask.f;ask=null;f(Date.now()+v*6e4)},
 langs:()=>{langOpen=!langOpen;render()},
 no:()=>{ask=null;render()},yes:()=>{const f=ask.f;ask=null;f()},
 upd:()=>{reloading=true;waiting.postMessage('update')},
 inst:async()=>{const e=installEv;installEv=null;await e.prompt();render()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b.dataset.v,b)});
document.addEventListener('input',e=>{const el=e.target,k=el.dataset.i;if(!k||!D)return;
  if(k==='kg'){D.lines[el.dataset.v].kg=el.value;reSum()}
  if(k==='name')D.name=el.value;if(k==='addr'&&D.dlv)D.dlv.a=el.value;
  if(k==='phone'){D.phone=phoneInput(el);if(D.bad||D.phone.length>9)phMark()}});
document.addEventListener('focusin',e=>{if(e.target.dataset.i==='kg')e.target.select()});
document.addEventListener('focusout',e=>{if(e.target.dataset.i==='phone'&&D&&$('#phe'))phMark()});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.i)e.target.blur()});

/* Push */
const VAPID='BPHCS-_t_UdPbQsvKcINcgyjB94CyKqJ4TJQx-79Y2UQrYL8VLAilYt_XfMojePTX8xiQ-XRMDvYNJpumLbKiv8';
const canPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
async function getSub(){const r=await navigator.serviceWorker.ready;
  if(r.scope!==new URL('./',location.href).href)throw Error('scope'); // the other app's worker, ours is still installing
  return await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(VAPID.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))})}

/* calm() tells whether the screen may be redrawn without disturbing the person typing */
function startPwa(calm){
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e;if(calm())render()});
  if(!('serviceWorker'in navigator))return;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading)location.reload()});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    const see=()=>{if(r.waiting&&r.active){waiting=r.waiting;if(calm())render()}};see();
    r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed')see()})});
    const chk=()=>r.update().catch(()=>{});setInterval(chk,18e5);document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()})}).catch(()=>{})}
