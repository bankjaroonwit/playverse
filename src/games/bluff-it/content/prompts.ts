/**
 * Bluff It story prompts — everyone should have a real answer for each, so the teller
 * can tell the truth OR make one up (D-010). Family friendly (D-011). "id|th|en".
 */
export interface Prompt {
  id: string;
  th: string;
  en: string;
}

const RAW = `
pet|เล่าเรื่องสัตว์เลี้ยงตัวแรกของคุณ (หรือตัวที่อยากเลี้ยง)|Tell us about your first pet (or the one you wanted)
lost|เล่าเรื่องตอนที่คุณหลงทาง|Tell us about a time you got lost
food-hate|อาหารที่คุณเกลียดที่สุดตอนเด็กคืออะไร เพราะอะไร|What food did you hate as a kid, and why?
food-love|อาหารที่คุณกินได้ทุกวันไม่เบื่อคืออะไร|What food could you eat every day?
injury|เล่าเรื่องตอนที่คุณหกล้มหรือบาดเจ็บแบบขำ ๆ|Tell us about a funny fall or bump you had
teacher|เล่าเรื่องครูที่คุณจำได้มากที่สุด|Tell us about the teacher you remember most
trip|ทริปเที่ยวที่สนุกที่สุดของคุณ|Your most fun trip ever
scary|เรื่องที่ทำให้คุณกลัวที่สุดตอนเด็ก|What scared you most as a kid?
talent|ความสามารถพิเศษแปลก ๆ ที่คุณมี|A strange hidden talent you have
gift|ของขวัญที่ดีที่สุดที่คุณเคยได้|The best present you ever got
gift-bad|ของขวัญที่แปลกที่สุดที่คุณเคยได้|The weirdest present you ever got
dream|ฝันที่แปลกที่สุดที่คุณจำได้|The strangest dream you remember
celebrity|คุณเคยเจอคนดังไหม เล่าให้ฟัง|Have you ever met someone famous? Tell us
embarrass|เรื่องน่าอายเล็ก ๆ ที่คุณยอมเล่าได้|A small embarrassing moment you don't mind sharing
hobby|งานอดิเรกที่คุณเคยลองแล้วเลิก|A hobby you tried and gave up
nickname|ที่มาของชื่อเล่นของคุณ|How you got your nickname
first-job|งานแรกหรือหน้าที่แรกที่ได้รับผิดชอบ|Your first job or first big responsibility
broke|ของที่คุณเคยทำพังแล้วแอบซ่อน|Something you broke and secretly hid
animal|เรื่องที่คุณเจอสัตว์แบบไม่คาดคิด|A surprise encounter with an animal
rain|เรื่องที่เกิดขึ้นตอนฝนตกหนัก|Something that happened in a heavy storm
school-trip|ทัศนศึกษาที่จำได้ไม่ลืม|A school trip you'll never forget
contest|การแข่งขันที่คุณเคยลงแข่ง|A contest or race you took part in
cook|อาหารที่คุณเคยทำแล้วพัง|A dish you cooked that went wrong
movie|หนังหรือการ์ตูนที่ทำให้คุณร้องไห้|A movie or cartoon that made you cry
song|เพลงที่คุณร้องได้ทั้งเพลง|A song you know every word of
collection|ของที่คุณเคยสะสม|Something you used to collect
sport|กีฬาที่คุณเคยเล่นแล้วเก่งหรือแย่มาก|A sport you were great or terrible at
fear|สิ่งที่คุณกลัวทั้งที่ไม่น่ากลัว|Something you're afraid of that isn't scary
superpower|ถ้ามีพลังพิเศษได้ 1 อย่างจะเอาอะไร และเคยฝันถึงไหม|Which superpower would you pick, and why?
hero|คนที่เป็นไอดอลของคุณตอนเด็ก|Who was your childhood hero?
lie-kid|โกหกครั้งแรกที่จำได้ตอนเด็ก|The first fib you remember telling as a kid
prize|รางวัลที่คุณเคยได้|A prize or award you once won
night|คืนที่คุณนอนไม่หลับ เกิดอะไรขึ้น|A night you couldn't sleep — what happened?
birthday|วันเกิดที่จำได้มากที่สุด|Your most memorable birthday
holiday|วันหยุดที่ไม่เป็นไปตามแผน|A holiday that didn't go to plan
bus|เรื่องแปลกที่เจอบนรถเมล์หรือรถไฟ|Something odd that happened on a bus or train
neighbour|เพื่อนบ้านที่คุณจำได้|A neighbour you remember
game|เกมที่คุณเคยติดงอมแงม|A game you were totally hooked on
plant|ต้นไม้ที่คุณเคยปลูก|A plant you once grew
phone|ตอนที่คุณทำมือถือหายหรือพัง|A time you lost or broke a phone
haircut|ทรงผมที่แย่ที่สุดของคุณ|Your worst haircut
costume|ชุดแฟนซีที่คุณเคยใส่|A costume you once wore
friend-first|เพื่อนคนแรกที่คุณจำได้|The first friend you remember
mistake-name|ตอนที่คุณเรียกชื่อคนผิด|A time you called someone the wrong name
snack|ขนมที่คุณแอบกินบ่อยที่สุด|The snack you secretly eat most
beach|เรื่องที่เกิดขึ้นที่ทะเล|Something that happened at the beach
camping|ค้างแรมหรือนอนนอกบ้านครั้งแรก|Your first sleepover or camping night
ghost|เรื่องลึกลับที่คุณเคยเจอ|A spooky thing that happened to you
skill-learn|สิ่งที่คุณหัดทำได้เองโดยไม่มีใครสอน|Something you taught yourself
promise|สัญญาที่คุณทำไม่ได้|A promise you couldn't keep
race|ตอนที่คุณวิ่งหนีอะไรสักอย่าง|A time you ran away from something
sing-public|ตอนที่คุณต้องร้องเพลงหรือพูดต่อหน้าคนเยอะ ๆ|A time you sang or spoke in front of a crowd
weird-food|อาหารที่แปลกที่สุดที่คุณเคยลอง|The weirdest food you've tried
rescue|ตอนที่คุณช่วยใครบางคน|A time you helped someone out
saved|ตอนที่มีคนช่วยคุณไว้|A time someone helped you out
room|ห้องนอนในฝันของคุณตอนเด็ก|Your dream bedroom as a kid
wish|ของที่อยากได้มากแต่ไม่เคยได้|Something you really wanted but never got
toy|ของเล่นชิ้นโปรดตอนเด็ก|Your favourite toy as a kid
cartoon|ตัวการ์ตูนที่คุณอยากเป็น|A cartoon character you wanted to be
music-instr|เครื่องดนตรีที่คุณเคยลองเล่น|An instrument you tried to play
wrong-place|ตอนที่คุณไปผิดที่หรือผิดวัน|A time you went to the wrong place or day
lucky|วันที่โชคดีที่สุดของคุณ|Your luckiest day
unlucky|วันที่ซวยที่สุดแต่ตอนนี้ขำได้|Your unluckiest day that's funny now
secret-skill|อาหารหรือเมนูที่คุณทำอร่อยที่สุด|The dish you cook best
kindness|ความใจดีของคนแปลกหน้าที่คุณเคยได้รับ|A kindness from a stranger
lost-item|ของที่หายแล้วเจอในที่แปลกที่สุด|Something you lost and found in the strangest place
early|ครั้งที่คุณตื่นเช้าที่สุดเพื่อทำอะไรบางอย่าง|The earliest you ever woke up for something
rule|กฎในบ้านที่แปลกที่สุดตอนเด็ก|The strangest house rule when you were a kid
future|ตอนเด็กคุณอยากเป็นอะไรเมื่อโตขึ้น|What did you want to be when you grew up?
festival|เทศกาลที่คุณชอบที่สุดและเรื่องที่เกิดขึ้น|Your favourite festival and a story from it
rainy-day|สิ่งที่คุณชอบทำวันฝนตก|What you love doing on rainy days
`;

export const PROMPTS: Prompt[] = RAW.trim()
  .split('\n')
  .map((line) => {
    const [id, th, en] = line.split('|');
    return { id: id!.trim(), th: th!.trim(), en: en!.trim() };
  });
