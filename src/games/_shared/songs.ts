/**
 * Song catalogue for the music games (725 songs; first 215 checked 2026-12-03, 225
 * added 2026-12-05, 167 TikTok / teen hits and
 * 73 Gen Z childhood hits added 2026-12-07, 45 hits of 2026 added 2026-12-22).
 *
 * - International: Billboard Year-End Hot 100 top songs, 1980–2025 (2–4 per year),
 *   plus well-known rock, hip-hop / R&B, pop and K-pop hits (year = release year).
 * - Thai: hits from the 90s to 2025, kept only when the official music video has
 *   millions of views (most have tens to hundreds of millions) or the song was a
 *   year-end chart / Spotify Wrapped Thailand hit. The 2026-12-05 additions also take
 *   well-known artists' most popular tracks on Apple Music Thailand (mostly luk thung).
 * - Every song has a genre for the genre setting (songCategories.ts).
 * - Each song is matched to its single/album track on Apple Music Thailand (no live,
 *   remix, karaoke or compilation-of-many-songs uploads). Only the track id is stored;
 *   the 30-second preview is fetched at play time (itunes.ts). No audio or lyrics here.
 */
import { SONG_GENRES, SONG_LANGS, type SongGenre, type SongLang } from './songCategories';

export type Genre = 'pop' | 'rock' | 'hiphop' | 'country' | 'kpop';

export interface Song {
  title: string;
  artist: string;
  lang: 'th' | 'intl';
  /** pop, rock, hiphop (incl. R&B), country (Thai: ลูกทุ่ง/หมอลำ) or kpop. */
  genre: Genre;
  /** Apple Music / iTunes track id (Thailand store). */
  itunes: number;
  /** Chart year (international songs: Billboard Year-End). */
  year?: number;
  /** A TikTok / teen hit (the "TikTok hits" setting). */
  tiktok?: boolean;
  /** A hit of 2005–2015, when Gen Z were kids (the "Gen Z childhood" setting). */
  genz?: boolean;
  /** A hit of 2026 (the "2026 hits" setting). */
  fresh?: boolean;
}

const S = (
  title: string,
  artist: string,
  lang: Song['lang'],
  genre: Genre,
  itunes: number,
  year?: number,
): Song => ({ title, artist, lang, genre, itunes, year });

const CATALOGUE: Song[] = [
  // ── Thai ──
  S('ด้วยรักและผูกพัน', 'เบิร์ด ธงไชย', 'th', 'pop', 1792746910),
  S('ต้องโทษดาว', 'เบิร์ด ธงไชย', 'th', 'pop', 1792748734),
  S('ฝากฟ้าทะเลฝัน', 'เบิร์ด ธงไชย', 'th', 'pop', 1792746909),
  S('ก็เคยสัญญา', 'อัสนี วสันต์', 'th', 'rock', 1793398761),
  S('โลกทั้งใบให้นายคนเดียว', 'เต๋า สมชาย', 'th', 'pop', 1798528513),
  S('อย่าพูดเลย', 'Raptor', 'th', 'pop', 1754157861),
  S('ซมซาน', 'LOSO', 'th', 'rock', 1792755252),
  S('ใจสั่งมา', 'LOSO', 'th', 'rock', 1793251307),
  S('ไม่ต้องห่วงฉัน', 'LOSO', 'th', 'rock', 1792753365),
  S('ไม่คิดนอกใจ', 'LOSO', 'th', 'rock', 1792748152),
  S('อยากบอกว่าเสียใจ', 'LOSO', 'th', 'rock', 1793251833),
  S('ขี้หึง', 'Silly Fools', 'th', 'rock', 1793130464),
  S('คิดถึง', 'Silly Fools', 'th', 'rock', 1793129489),
  S('บุษบา', 'Moderndog', 'th', 'rock', 557702865),
  S('เมด อิน ไทยแลนด์', 'คาราบาว', 'th', 'rock', 254170416),
  S('ดอกหญ้าในป่าปูน', 'ต่าย อรทัย', 'th', 'country', 1792837511),
  S('ความเชื่อ', 'Bodyslam', 'th', 'rock', 1792752842),
  S('ยาพิษ', 'Bodyslam', 'th', 'rock', 1792752835),
  S('เรือเล็กควรออกจากฝั่ง', 'Bodyslam', 'th', 'rock', 1793624673),
  S('ขอบฟ้า', 'Bodyslam', 'th', 'rock', 1792749728),
  S('คราม', 'Bodyslam', 'th', 'rock', 1792752792),
  S('งมงาย', 'Bodyslam', 'th', 'rock', 1021308253),
  S('ซ่อนกลิ่น', 'Palmy', 'th', 'pop', 1792747897),
  S('เล่นของสูง', 'Big Ass', 'th', 'rock', 1792753218),
  S('ทิ้งไว้กลางทาง', 'Potato', 'th', 'rock', 1792747842),
  S('ปากดี', 'Potato', 'th', 'rock', 1792753494),
  S('สิ่งของ', 'Klear', 'th', 'pop', 1793129966),
  S('ไม่บอกเธอ', 'Bedroom Audio', 'th', 'pop', 1685271016),
  S('ไกลแค่ไหน คือ ใกล้', 'Getsunova', 'th', 'pop', 1793458397),
  S('คำถามซึ่งไร้คนตอบ', 'Getsunova', 'th', 'pop', 1793075510),
  S('คู่ชีวิต', 'Cocktail', 'th', 'rock', 1792752169),
  S('เธอ', 'Cocktail', 'th', 'rock', 1792752422),
  S('ขอ', 'Lomosonic', 'th', 'rock', 1793078707),
  S('เวลาเธอยิ้ม', 'Polycat', 'th', 'pop', 1219179091),
  S('คู่กัน', 'Scrubb', 'th', 'pop', 1497294212),
  S('ขัดใจ', 'Colorpitch', 'th', 'pop', 1574496379),
  S('อ้าว', 'Atom ชนกันต์', 'th', 'pop', 1792747495),
  S('ทางของฝุ่น', 'Atom ชนกันต์', 'th', 'pop', 1792752615),
  S('แพ้ทาง', 'Labanoon', 'th', 'rock', 1793309811),
  S('คุกกี้เสี่ยงทาย', 'BNK48', 'th', 'pop', 1319442143),
  S('Lover Boy', 'Phum Viphurit', 'th', 'pop', 1477798214),
  S('ภูมิแพ้กรุงเทพ', 'ป้าง นครินทร์ ft. ตั๊กแตน ชลดา', 'th', 'country', 1792753950),
  S('ก่อนฤดูฝน', 'The Toys', 'th', 'pop', 1830150038),
  S('ภาพจำ', 'ป๊อบ ปองกูล', 'th', 'pop', 1792756076),
  S('ฝนตกไหม', 'Three Man Down', 'th', 'pop', 1792752632),
  S('ถ้าเธอรักฉันจริง', 'Three Man Down', 'th', 'pop', 1792752621),
  S('ถ้าเขาจะรัก', 'First Anuwat', 'th', 'pop', 6778622779),
  S('นะหน้าทอง', 'โจอี้ ภูวศิษฐ์', 'th', 'country', 1793013554),
  S('ทักครับ', 'Lipta ft. GUYGEEGEE', 'th', 'pop', 1836152468),
  S('เพื่อนเล่น ไม่เล่นเพื่อน', 'Tilly Birds ft. MILLI', 'th', 'pop', 1792753812),
  S('ถ้าเราเจอกันอีก', 'Tilly Birds', 'th', 'pop', 1792755131),
  S('ทรงอย่างแบด', 'Paper Planes', 'th', 'rock', 1793089546),
  S('แค่เธอ', 'Jeff Satur', 'th', 'pop', 1684982165),
  S('ซ่อน (ไม่) หา', 'Jeff Satur', 'th', 'pop', 1737411794),
  S('ที่คั่นหนังสือ', 'Bowkylion ft. Nont Tanont', 'th', 'pop', 1829905640),
  S('คาเฟอีน', 'หญิงลี ศรีจุมพล', 'th', 'country', 1793455056),
  S('ขอใจเธอแลกเบอร์โทร', 'หญิงลี ศรีจุมพล', 'th', 'country', 1793330679),
  S('คิดฮอดจังภูลังกา', 'เวียง นฤมล', 'th', 'country', 1793460966),
  S('เลือดกรุ๊ปบี', 'เอิ๊ก ชาลิสา', 'th', 'country', 1662854688),
  S('นครดารา', 'YOUNGOHM', 'th', 'hiphop', 1844797799),
  S('ฝืนใจหน่อยได้ไหม', 'ไผ่ พงศธร', 'th', 'country', 1793433141),
  S('ผู้สาวขาเลาะ', 'ลำไย ไหทองคำ', 'th', 'country', 1230805014),
  S('ลูกสบายดี', 'ก้อง ห้วยไร่', 'th', 'country', 1859695758),
  S('เรื่องที่ขอ', 'Lula', 'th', 'pop', 1793075504),
  S('ไม่อยู่ในชีวิตแต่อยู่ในหัวใจ', 'Lula', 'th', 'pop', 1793074289),
  S('STUNNER', 'TEN', 'th', 'pop', 1802203640),
  // ── International (Billboard Year-End) ──
  S('Call Me', 'Blondie', 'intl', 'rock', 716231650, 1980),
  S('Another Brick in the Wall, Pt. 2', 'Pink Floyd', 'intl', 'rock', 1065975638, 1980),
  S('Bette Davis Eyes', 'Kim Carnes', 'intl', 'pop', 724363409, 1981),
  S('Endless Love', 'Diana Ross & Lionel Richie', 'intl', 'pop', 1440842122, 1981),
  S("Jessie's Girl", 'Rick Springfield', 'intl', 'rock', 1653703396, 1981),
  S('Physical', 'Olivia Newton-John', 'intl', 'pop', 6778511266, 1982),
  S('Eye of the Tiger', 'Survivor', 'intl', 'rock', 254685026, 1982),
  S("I Love Rock 'N Roll", 'Joan Jett', 'intl', 'rock', 1881685586, 1982),
  S('Every Breath You Take', 'The Police', 'intl', 'rock', 1440674160, 1983),
  S('Billie Jean', 'Michael Jackson', 'intl', 'pop', 1883770432, 1983),
  S('Flashdance... What a Feeling', 'Irene Cara', 'intl', 'pop', 399410744, 1983),
  S('Beat It', 'Michael Jackson', 'intl', 'pop', 269573341, 1983),
  S('When Doves Cry', 'Prince', 'intl', 'pop', 212972932, 1984),
  S("What's Love Got to Do with It", 'Tina Turner', 'intl', 'pop', 1734208968, 1984),
  S('Footloose', 'Kenny Loggins', 'intl', 'pop', 1164757333, 1984),
  S('Careless Whisper', 'George Michael', 'intl', 'pop', 429945616, 1985),
  S('Like a Virgin', 'Madonna', 'intl', 'pop', 80815215, 1985),
  S('Wake Me Up Before You Go-Go', 'Wham!', 'intl', 'pop', 193084947, 1985),
  S('Take On Me', 'a-ha', 'intl', 'pop', 380907765, 1985),
  S('Say You, Say Me', 'Lionel Richie', 'intl', 'pop', 1443932453, 1986),
  S('Broken Wings', 'Mr. Mister', 'intl', 'rock', 1378301417, 1986),
  S('Walk Like an Egyptian', 'The Bangles', 'intl', 'pop', 185868578, 1987),
  S('I Wanna Dance with Somebody', 'Whitney Houston', 'intl', 'pop', 840431935, 1987),
  S("Nothing's Gonna Stop Us Now", 'Starship', 'intl', 'rock', 1446278331, 1987),
  S('Faith', 'George Michael', 'intl', 'pop', 395918958, 1988),
  S('Never Gonna Give You Up', 'Rick Astley', 'intl', 'pop', 1624945512, 1988),
  S("Sweet Child O' Mine", "Guns N' Roses", 'intl', 'rock', 1377826892, 1988),
  S('Every Rose Has Its Thorn', 'Poison', 'intl', 'rock', 716552556, 1989),
  S('Straight Up', 'Paula Abdul', 'intl', 'pop', 724269060, 1989),
  S('Hold On', 'Wilson Phillips', 'intl', 'pop', 723895262, 1990),
  S('It Must Have Been Love', 'Roxette', 'intl', 'pop', 976541447, 1990),
  S('Nothing Compares 2 U', "Sinéad O'Connor", 'intl', 'pop', 1629188999, 1990),
  S('Vogue', 'Madonna', 'intl', 'pop', 80812397, 1990),
  S('(Everything I Do) I Do It for You', 'Bryan Adams', 'intl', 'rock', 1440784715, 1991),
  S('Gonna Make You Sweat', 'C+C Music Factory', 'intl', 'hiphop', 349288792, 1991),
  S('End of the Road', 'Boyz II Men', 'intl', 'hiphop', 1440773473, 1992),
  S('Baby Got Back', 'Sir Mix-a-Lot', 'intl', 'hiphop', 572957598, 1992),
  S('Jump', 'Kris Kross', 'intl', 'hiphop', 170147030, 1992),
  S('I Will Always Love You', 'Whitney Houston', 'intl', 'pop', 388151901, 1993),
  S("Can't Help Falling in Love", 'UB40', 'intl', 'pop', 724633818, 1993),
  S("That's the Way Love Goes", 'Janet Jackson', 'intl', 'hiphop', 1388413850, 1993),
  S('The Sign', 'Ace of Base', 'intl', 'pop', 293814574, 1994),
  S('I Swear', 'All-4-One', 'intl', 'hiphop', 300974587, 1994),
  S('The Power of Love', 'Celine Dion', 'intl', 'pop', 1057578790, 1994),
  S('Hero', 'Mariah Carey', 'intl', 'pop', 269295868, 1994),
  S("Gangsta's Paradise", 'Coolio', 'intl', 'hiphop', 1604645502, 1995),
  S('Waterfalls', 'TLC', 'intl', 'hiphop', 270246724, 1995),
  S('Kiss from a Rose', 'Seal', 'intl', 'pop', 302788219, 1995),
  S('Macarena', 'Los del Río', 'intl', 'pop', 374518110, 1996),
  S('One Sweet Day', 'Mariah Carey', 'intl', 'pop', 169962196, 1996),
  S('Because You Loved Me', 'Celine Dion', 'intl', 'pop', 479205042, 1996),
  S('Always Be My Baby', 'Mariah Carey', 'intl', 'pop', 169962272, 1996),
  S("I'll Be Missing You", 'Puff Daddy ft. Faith Evans', 'intl', 'hiphop', 80969486, 1997),
  S('Un-Break My Heart', 'Toni Braxton', 'intl', 'hiphop', 526521417, 1997),
  S('The Boy Is Mine', 'Brandy & Monica', 'intl', 'hiphop', 20913041, 1998),
  S("You're Still the One", 'Shania Twain', 'intl', 'country', 1445669197, 1998),
  S('Truly Madly Deeply', 'Savage Garden', 'intl', 'pop', 157485088, 1998),
  S('How Do I Live', 'LeAnn Rimes', 'intl', 'country', 79590476, 1998),
  S('Believe', 'Cher', 'intl', 'pop', 73273491, 1999),
  S('No Scrubs', 'TLC', 'intl', 'hiphop', 298575248, 1999),
  S('...Baby One More Time', 'Britney Spears', 'intl', 'pop', 337963635, 1999),
  S('Breathe', 'Faith Hill', 'intl', 'country', 321981540, 2000),
  S('Smooth', 'Santana ft. Rob Thomas', 'intl', 'rock', 422304322, 2000),
  S('Hanging by a Moment', 'Lifehouse', 'intl', 'rock', 1440895073, 2001),
  S("Fallin'", 'Alicia Keys', 'intl', 'hiphop', 256937038, 2001),
  S('Drops of Jupiter', 'Train', 'intl', 'rock', 311629509, 2001),
  S('How You Remind Me', 'Nickelback', 'intl', 'rock', 719617242, 2002),
  S('Hot in Herre', 'Nelly', 'intl', 'hiphop', 1440735156, 2002),
  S('Dilemma', 'Nelly', 'intl', 'hiphop', 158821282, 2002),
  S('Wherever You Will Go', 'The Calling', 'intl', 'rock', 407593225, 2002),
  S('In da Club', '50 Cent', 'intl', 'hiphop', 1440877090, 2003),
  S('Get Busy', 'Sean Paul', 'intl', 'hiphop', 1652782418, 2003),
  S('Crazy in Love', 'Beyoncé', 'intl', 'hiphop', 208624172, 2003),
  S('Yeah!', 'Usher', 'intl', 'hiphop', 386153478, 2004),
  S("If I Ain't Got You", 'Alicia Keys', 'intl', 'hiphop', 1714012402, 2004),
  S('This Love', 'Maroon 5', 'intl', 'pop', 1440851719, 2004),
  S('We Belong Together', 'Mariah Carey', 'intl', 'hiphop', 1549739422, 2005),
  S('Hollaback Girl', 'Gwen Stefani', 'intl', 'pop', 1491226770, 2005),
  S('Since U Been Gone', 'Kelly Clarkson', 'intl', 'pop', 259987993, 2005),
  S('Bad Day', 'Daniel Powter', 'intl', 'pop', 63816165, 2006),
  S('Promiscuous', 'Nelly Furtado', 'intl', 'pop', 1442463848, 2006),
  S("Hips Don't Lie", 'Shakira', 'intl', 'pop', 1817217411, 2006),
  S('Irreplaceable', 'Beyoncé', 'intl', 'hiphop', 296790943, 2007),
  S('Umbrella', 'Rihanna ft. JAY-Z', 'intl', 'pop', 1441154437, 2007),
  S("Big Girls Don't Cry", 'Fergie', 'intl', 'pop', 1618122664, 2007),
  S('Low', 'Flo Rida ft. T-Pain', 'intl', 'hiphop', 308035429, 2008),
  S('Bleeding Love', 'Leona Lewis', 'intl', 'pop', 270153278, 2008),
  S('No One', 'Alicia Keys', 'intl', 'hiphop', 294461792, 2008),
  S('Apologize', 'OneRepublic', 'intl', 'pop', 1444039567, 2008),
  S('Boom Boom Pow', 'The Black Eyed Peas', 'intl', 'pop', 1470471775, 2009),
  S('Poker Face', 'Lady Gaga', 'intl', 'pop', 1444190482, 2009),
  S('I Gotta Feeling', 'The Black Eyed Peas', 'intl', 'pop', 1446016735, 2009),
  S('Love Story', 'Taylor Swift', 'intl', 'pop', 1440670792, 2009),
  S('Tik Tok', 'Kesha', 'intl', 'pop', 381237322, 2010),
  S('Hey, Soul Sister', 'Train', 'intl', 'pop', 425320500, 2010),
  S('California Gurls', 'Katy Perry', 'intl', 'pop', 1013032940, 2010),
  S('Rolling in the Deep', 'Adele', 'intl', 'pop', 413623679, 2011),
  S('Party Rock Anthem', 'LMFAO', 'intl', 'pop', 1440756789, 2011),
  S('Firework', 'Katy Perry', 'intl', 'pop', 716084636, 2011),
  S('Somebody That I Used to Know', 'Gotye ft. Kimbra', 'intl', 'pop', 1445886556, 2012),
  S('Call Me Maybe', 'Carly Rae Jepsen', 'intl', 'pop', 1444320162, 2012),
  S('We Are Young', 'fun.', 'intl', 'pop', 463207147, 2012),
  S('Payphone', 'Maroon 5', 'intl', 'pop', 1440806731, 2012),
  S('Gangnam Style', 'PSY', 'intl', 'kpop', 1452862511, 2012),
  S('Thrift Shop', 'Macklemore', 'intl', 'hiphop', 560097550, 2013),
  S('Radioactive', 'Imagine Dragons', 'intl', 'rock', 1440830119, 2013),
  S("Can't Hold Us", 'Macklemore', 'intl', 'hiphop', 560097694, 2013),
  S('Happy', 'Pharrell Williams', 'intl', 'pop', 863835363, 2014),
  S('Dark Horse', 'Katy Perry', 'intl', 'pop', 1440871474, 2014),
  S('All of Me', 'John Legend', 'intl', 'hiphop', 1345743994, 2014),
  S('Counting Stars', 'OneRepublic', 'intl', 'pop', 1440854049, 2014),
  S('Uptown Funk', 'Mark Ronson ft. Bruno Mars', 'intl', 'pop', 956024318, 2015),
  S('Thinking Out Loud', 'Ed Sheeran', 'intl', 'pop', 1747957555, 2015),
  S('See You Again', 'Wiz Khalifa ft. Charlie Puth', 'intl', 'hiphop', 1137789939, 2015),
  S('Love Yourself', 'Justin Bieber', 'intl', 'pop', 1440829613, 2016),
  S('Sorry', 'Justin Bieber', 'intl', 'pop', 1440826320, 2016),
  S('One Dance', 'Drake', 'intl', 'hiphop', 1440841384, 2016),
  S('Stressed Out', 'Twenty One Pilots', 'intl', 'rock', 974485474, 2016),
  S('Shape of You', 'Ed Sheeran', 'intl', 'pop', 1193701392, 2017),
  S('Despacito', 'Luis Fonsi ft. Daddy Yankee', 'intl', 'pop', 1445025224, 2017),
  S("That's What I Like", 'Bruno Mars', 'intl', 'pop', 1161504043, 2017),
  S('Something Just Like This', 'The Chainsmokers & Coldplay', 'intl', 'pop', 1207120448, 2017),
  S("God's Plan", 'Drake', 'intl', 'hiphop', 1406109863, 2018),
  S('Perfect', 'Ed Sheeran', 'intl', 'pop', 1193701400, 2018),
  S('Havana', 'Camila Cabello', 'intl', 'pop', 1321217032, 2018),
  S('Old Town Road', 'Lil Nas X', 'intl', 'hiphop', 1456313177, 2019),
  S('Sunflower', 'Post Malone & Swae Lee', 'intl', 'hiphop', 1698404910, 2019),
  S('bad guy', 'Billie Eilish', 'intl', 'pop', 1450695739, 2019),
  S('Blinding Lights', 'The Weeknd', 'intl', 'pop', 1505683988, 2020),
  S('Circles', 'Post Malone', 'intl', 'pop', 1477887285, 2020),
  S("Don't Start Now", 'Dua Lipa', 'intl', 'pop', 1538003635, 2020),
  S('Dynamite', 'BTS', 'intl', 'kpop', 1627575419, 2020),
  S('Levitating', 'Dua Lipa', 'intl', 'pop', 1552269073, 2021),
  S('Save Your Tears', 'The Weeknd', 'intl', 'pop', 1499386369, 2021),
  S('good 4 u', 'Olivia Rodrigo', 'intl', 'pop', 1560735856, 2021),
  S('Heat Waves', 'Glass Animals', 'intl', 'pop', 1606896972, 2022),
  S('As It Was', 'Harry Styles', 'intl', 'pop', 1615585008, 2022),
  S('STAY', 'The Kid LAROI & Justin Bieber', 'intl', 'pop', 1574968888, 2022),
  S('Easy On Me', 'Adele', 'intl', 'pop', 1590036021, 2022),
  S('Flowers', 'Miley Cyrus', 'intl', 'pop', 1702906535, 2023),
  S('Kill Bill', 'SZA', 'intl', 'hiphop', 1657869393, 2023),
  S('Anti-Hero', 'Taylor Swift', 'intl', 'pop', 1651516417, 2023),
  S('Lose Control', 'Teddy Swims', 'intl', 'pop', 1691699836, 2024),
  S('A Bar Song (Tipsy)', 'Shaboozey', 'intl', 'country', 1811448568, 2024),
  S('Beautiful Things', 'Benson Boone', 'intl', 'pop', 1724488124, 2024),
  S('APT.', 'ROSÉ & Bruno Mars', 'intl', 'kpop', 1771105935, 2024),
  S('Die With A Smile', 'Lady Gaga & Bruno Mars', 'intl', 'pop', 1762656732, 2025),
  S('BIRDS OF A FEATHER', 'Billie Eilish', 'intl', 'pop', 1739659142, 2025),
  S('luther', 'Kendrick Lamar & SZA', 'intl', 'hiphop', 1781270323, 2025),
  // ── Added 2026-12-05: more Thai songs (pop, rock, luk thung / mor lam) ──
  S('วาฬเกยตื้น', 'GUNGUN', 'th', 'pop', 1502562328),
  S('ทุกอย่าง', 'Scrubb', 'th', 'pop', 555751316),
  S('ใจความสำคัญ', 'Musketeers', 'th', 'pop', 948365566),
  S('พิง', 'Nont Tanont', 'th', 'pop', 1792968505),
  S('เพื่อนสนิท', 'Endorphine', 'th', 'pop', 1793285960),
  S('คิดถึง', 'Palmy', 'th', 'pop', 1793496777),
  S('ดาวหางฮัลเลย์', 'fellow fellow', 'th', 'pop', 1776762387),
  S('Mango Sticky Rice', 'MILLI', 'th', 'hiphop', 1753820227),
  S('ลงใจ', 'Bowkylion', 'th', 'pop', 1829232175),
  S('ไม่เคย', '25 Hours', 'th', 'pop', 1793377106),
  S('ไปด้วยกันนะ', 'Christina Aguilar', 'th', 'pop', 1793384382),
  S('นับหนึ่ง', 'Billkin', 'th', 'pop', 1845312007),
  S('ยิ้มทั้งน้ำตา', 'Billkin', 'th', 'pop', 1674985234),
  S('แฟนใครปะคะ', 'PP Krit', 'th', 'pop', 6814338033),
  S('ลบไม่ได้ช่วยให้ลืม', 'Ink Waruntorn', 'th', 'pop', 1861522255),
  S('สักวันฉันจะหายดี', 'Ink Waruntorn', 'th', 'pop', 1861524534),
  S('หนังทุนต่ำ', 'Zom Marie', 'th', 'pop', 6768912121),
  S('พบกันใหม่', 'Polycat', 'th', 'pop', 1219179133),
  S('ข้อความรูปยิ้ม :)', 'Polycat', 'th', 'pop', 1764010444),
  S('ที่ชอบที่ชอบ', 'Jeff Satur', 'th', 'pop', 6824471860),
  S('เหงา...เข้าใจ', '4EVE', 'th', 'pop', 6798938086),
  S('ไกล', 'Musketeers', 'th', 'pop', 1066767071),
  S('คำยินดี', 'Klear', 'th', 'pop', 1793073611),
  S('ฉันมาบอกว่า', 'Season Five', 'th', 'pop', 6763197200),
  S('ไม่ไหวบอกไหว', 'Boy Peacemaker', 'th', 'pop', 1793073571),
  S('แค่...หายไป', 'Tilly Birds', 'th', 'pop', 6788307033),
  S('สลักจิต', 'Pop Pongkool', 'th', 'pop', 1792747349),
  S('ทุกนาทีที่สวยงาม', 'Nont Tanont', 'th', 'pop', 1635895631),
  S('แตกต่างเหมือนกัน', 'Getsunova', 'th', 'pop', 1793075235),
  S('ตุ๊กตาหน้ารถ', 'Lula', 'th', 'pop', 1793410575),
  S('ขอบคุณที่รักกัน', 'Potato', 'th', 'rock', 1792753461),
  S('ฤดูร้อน', 'Paradox', 'th', 'rock', 1792752410),
  S('แสงสุดท้าย', 'Bodyslam', 'th', 'rock', 1792752798),
  S('ชีวิตยังคงสวยงาม', 'Bodyslam', 'th', 'rock', 1793624677),
  S('ความรักทำให้คนตาบอด', 'Bodyslam', 'th', 'rock', 1792752838),
  S('ผิดที่ไว้ใจ', 'Silly Fools', 'th', 'rock', 1793397840),
  S('กอด', 'Clash', 'th', 'rock', 1793010582),
  S('อยู่ตรงนี้เสมอ', 'Clash', 'th', 'rock', 1793188057),
  S('ขอเจ็บแทน', 'Clash', 'th', 'rock', 1792862603),
  S('หลับข้ามวัน', 'Sweet Mullet', 'th', 'rock', 1793089143),
  S('ขอเป็นตัวเลือก', 'Kala', 'th', 'rock', 1793007309),
  S('พบเพื่อเพียงผ่าน', 'Zeal', 'th', 'rock', 1792875723),
  S('เพลงของเรา', 'Tattoo Colour', 'th', 'rock', 1221366839),
  S('เสแสร้ง', 'Paper Planes', 'th', 'rock', 1793161787),
  S('ลมเปลี่ยนทิศ', 'Big Ass', 'th', 'rock', 1792749659),
  S('ไม่เดียงสา', 'Big Ass', 'th', 'rock', 1792747922),
  S('เท่าเดิม', 'Labanoon', 'th', 'rock', 1020804055),
  S('โง่', 'Silly Fools', 'th', 'rock', 1754713679),
  S('เขียนไว้ข้างเตียง', 'Paradox', 'th', 'rock', 1792747650),
  S('ความรู้สึกของวันนี้', 'Lomosonic', 'th', 'rock', 1793078532),
  S('สิ่งที่ฉันเป็น', 'Ebola', 'th', 'rock', 252137738),
  S('คิดถึงฉันไหมเวลาที่เธอ...', 'Taxi', 'th', 'rock', 1792748090),
  S('เกินห้ามใจ', 'Hi-Rock', 'th', 'rock', 1754147556),
  S('พื้นที่ทับซ้อน', 'จินตหรา พูนลาภ', 'th', 'country', 1472310111),
  S('สาวนักเรียนตำตอ', 'จินตหรา พูนลาภ', 'th', 'country', 1481946174),
  S('จ้างมันเต๊อะ', 'กระแต อาร์ สยาม', 'th', 'country', 1754711792),
  S('คำสุดท้าย', 'แจ็ค ลูกอีสาน', 'th', 'country', 1505020852),
  S('#ขอแท็กแฟนเก่า', 'ต้าร์ ตจว.', 'th', 'country', 1451941132),
  S('ผู้บ่าวเก่า', 'เต๊ะ ตระกูลตอ', 'th', 'country', 1502026288),
  S('สบาย สบาย', 'เบิร์ด ธงไชย', 'th', 'pop', 1792753048),
  S('คู่กัด', 'เบิร์ด ธงไชย', 'th', 'pop', 1792752706),
  S('ขอบใจจริงๆ', 'เบิร์ด ธงไชย', 'th', 'pop', 1792746768),
  S('Good Morning Teacher', 'Atom ชนกันต์', 'th', 'pop', 1792752611),
  S('ทะเลใจ', 'คาราบาว', 'th', 'rock', 250984354),
  S('บัวลอย', 'คาราบาว', 'th', 'rock', 252128059),
  S('หนุ่มน้อย', 'พงษ์สิทธิ์ คำภีร์', 'th', 'rock', 419519523),
  S('ยาใจคนจน', 'ไมค์ ภิรมย์พร', 'th', 'country', 1793091204),
  S('ไก่จ๋า', 'สายัณห์ สัญญา', 'th', 'country', 1754709354),
  S('ยามท้อขอโทรหา', 'มนต์แคน แก่นคูน', 'th', 'country', 1793481643),
  S('ความคิดถึงกำลังเดินทาง', 'ไมค์ ภิรมย์พร', 'th', 'country', 1793327957),
  S('รอเป็นคนถัดไป', 'ตั๊กแตน ชลดา', 'th', 'country', 1793128305),
  S('ไม่ใช่แฟนทำแทนไม่ได้', 'ตั๊กแตน ชลดา', 'th', 'country', 1793128005),
  S('ซังได้ซังแล้ว', 'ต่าย อรทัย', 'th', 'country', 1793210176),
  S('เต็มใจให้', 'ต่าย อรทัย', 'th', 'country', 1793380592),
  S('ตรงนั้นคือหน้าที่ ตรงนี้คือหัวใจ', 'มนต์แคน แก่นคูน', 'th', 'country', 1793467411),
  S('ให้บุญนำพา', 'ไหมไทย ใจตะวัน', 'th', 'country', 1785169880),
  S('นางฟ้าหรือยาพิษ', 'ไหมไทย ใจตะวัน', 'th', 'country', 935686531),
  S('พระจันทร์ยิ้ม', 'ยิ่งยง ยอดบัวงาม', 'th', 'country', 6763122803),
  S('แทงข้างหลัง', 'หญิงลี ศรีจุมพล', 'th', 'country', 1793334405),
  S('สั่งนาง', 'มนต์สิทธิ์ คำสร้อย', 'th', 'country', 1108894030),
  S('เมียเก่า', 'ดอกอ้อ ทุ่งทอง', 'th', 'country', 1793321887),
  S('จักรยานคนจน', 'ยอดรัก สลักใจ', 'th', 'country', 946126598),
  S('กลับไปถามเมียดูก่อน', 'สุนารี ราชสีมา', 'th', 'country', 1102680158),
  S('ยื้อ', 'ปรีชา ปัดภัย', 'th', 'country', 1822528918),
  // ── Added 2026-12-05: international rock, hip-hop / R&B, pop and K-pop ──
  S('Bohemian Rhapsody', 'Queen', 'intl', 'rock', 6781080934, 1975),
  S('Dancing Queen', 'ABBA', 'intl', 'pop', 1422648513, 1976),
  S('Hotel California', 'Eagles', 'intl', 'rock', 635770202, 1977),
  S("Don't Stop Me Now", 'Queen', 'intl', 'rock', 6781080314, 1979),
  S("Don't Stop Believin'", 'Journey', 'intl', 'rock', 1640102584, 1981),
  S('Africa', 'Toto', 'intl', 'rock', 185717604, 1982),
  S('Last Christmas', 'Wham!', 'intl', 'pop', 1169565326, 1984),
  S("Livin' On A Prayer", 'Bon Jovi', 'intl', 'rock', 1422955211, 1986),
  S('The Final Countdown', 'Europe', 'intl', 'rock', 196480329, 1986),
  S('With or Without You', 'U2', 'intl', 'rock', 1440894770, 1987),
  S('Wind of Change', 'Scorpions', 'intl', 'rock', 1440761801, 1990),
  S('Smells Like Teen Spirit', 'Nirvana', 'intl', 'rock', 1586410661, 1991),
  S('November Rain', "Guns N' Roses", 'intl', 'rock', 1440896193, 1991),
  S('25 Minutes', 'Michael Learns To Rock', 'intl', 'pop', 695968704, 1993),
  S('Zombie', 'The Cranberries', 'intl', 'rock', 1440735264, 1994),
  S('All I Want for Christmas Is You', 'Mariah Carey', 'intl', 'pop', 1480780254, 1994),
  S('Wonderwall', 'Oasis', 'intl', 'rock', 1814696058, 1995),
  S("That's Why (You Go Away)", 'Michael Learns To Rock', 'intl', 'pop', 989528473, 1995),
  S("Don't Look Back In Anger", 'Oasis', 'intl', 'rock', 537715387, 1996),
  S('Wannabe', 'Spice Girls', 'intl', 'pop', 1551249273, 1996),
  S('Everlong', 'Foo Fighters', 'intl', 'rock', 334812013, 1997),
  S('Californication', 'Red Hot Chili Peppers', 'intl', 'rock', 945575413, 1999),
  S('Still D.R.E.', 'Dr. Dre', 'intl', 'hiphop', 1444156738, 1999),
  S('I Want It That Way', 'Backstreet Boys', 'intl', 'pop', 1795046351, 1999),
  S("It's My Life", 'Bon Jovi', 'intl', 'rock', 1440677670, 2000),
  S('Yellow', 'Coldplay', 'intl', 'rock', 1122782283, 2000),
  S('Kryptonite', '3 Doors Down', 'intl', 'rock', 1440831107, 2000),
  S('Bye Bye Bye', 'NSYNC', 'intl', 'pop', 254906599, 2000),
  S('My Love', 'Westlife', 'intl', 'pop', 1861087861, 2000),
  S('In the End', 'Linkin Park', 'intl', 'rock', 528437613, 2001),
  S('Always On Time', 'Ja Rule', 'intl', 'hiphop', 1371597594, 2001),
  S('The Scientist', 'Coldplay', 'intl', 'rock', 1122776155, 2002),
  S('Complicated', 'Avril Lavigne', 'intl', 'rock', 315025823, 2002),
  S('Sk8er Boi', 'Avril Lavigne', 'intl', 'rock', 315025826, 2002),
  S('Lose Yourself', 'Eminem', 'intl', 'hiphop', 1440903439, 2002),
  S('Without Me', 'Eminem', 'intl', 'hiphop', 1440821643, 2002),
  S('Numb', 'Linkin Park', 'intl', 'rock', 590423552, 2003),
  S('Bring Me to Life', 'Evanescence', 'intl', 'rock', 1440666111, 2003),
  S('Hey Ya!', 'Outkast', 'intl', 'hiphop', 1774799818, 2003),
  S("Drop It Like It's Hot", 'Snoop Dogg', 'intl', 'hiphop', 1443396469, 2004),
  S('Lonely', 'Akon', 'intl', 'hiphop', 1446019275, 2004),
  S('Untitled (How Could This Happen to Me?)', 'Simple Plan', 'intl', 'rock', 1775800035, 2005),
  S('Welcome to the Black Parade', 'My Chemical Romance', 'intl', 'rock', 1156310692, 2006),
  S('So Sick', 'Ne-Yo', 'intl', 'hiphop', 1440783502, 2006),
  S('Free Loop', 'Daniel Powter', 'intl', 'pop', 63816163, 2006),
  S('Misery Business', 'Paramore', 'intl', 'rock', 604804763, 2007),
  S('Stronger', 'Kanye West', 'intl', 'hiphop', 1442846328, 2007),
  S('With You', 'Chris Brown', 'intl', 'hiphop', 267264889, 2007),
  S('Beautiful Girls', 'Sean Kingston', 'intl', 'hiphop', 263161421, 2007),
  S('Viva La Vida', 'Coldplay', 'intl', 'rock', 1122778616, 2008),
  S("I'm Yours", 'Jason Mraz', 'intl', 'pop', 272861677, 2008),
  S('Uprising', 'Muse', 'intl', 'rock', 991509754, 2009),
  S('Empire State of Mind', 'JAY-Z', 'intl', 'hiphop', 6781514665, 2009),
  S('Bad Romance', 'Lady Gaga', 'intl', 'pop', 1476095084, 2009),
  S('Gee', "Girls' Generation", 'intl', 'kpop', 854911644, 2009),
  S('OMG', 'Usher', 'intl', 'hiphop', 923691591, 2010),
  S('Just the Way You Are', 'Bruno Mars', 'intl', 'pop', 576670459, 2010),
  S('Grenade', 'Bruno Mars', 'intl', 'pop', 576670458, 2010),
  S('Fireflies', 'Owl City', 'intl', 'pop', 1440783289, 2010),
  S('Locked Out of Heaven', 'Bruno Mars', 'intl', 'pop', 573962551, 2012),
  S('Diamonds', 'Rihanna', 'intl', 'pop', 1443232440, 2012),
  S('Gentleman', 'PSY', 'intl', 'kpop', 1445151352, 2013),
  S('Growl', 'EXO', 'intl', 'kpop', 854908245, 2013),
  S('Do I Wanna Know?', 'Arctic Monkeys', 'intl', 'rock', 663097965, 2013),
  S('Wake Me Up', 'Avicii', 'intl', 'pop', 1807714114, 2013),
  S('Roar', 'Katy Perry', 'intl', 'pop', 1440871461, 2013),
  S('When I Was Your Man', 'Bruno Mars', 'intl', 'pop', 573962555, 2013),
  S('Fancy', 'Iggy Azalea', 'intl', 'hiphop', 1442872952, 2014),
  S('Shake It Off', 'Taylor Swift', 'intl', 'pop', 1445888394, 2014),
  S('Blank Space', 'Taylor Swift', 'intl', 'pop', 1445882174, 2014),
  S('Photograph', 'Ed Sheeran', 'intl', 'pop', 1747957549, 2014),
  S('Chandelier', 'Sia', 'intl', 'pop', 882945383, 2014),
  S('All About That Bass', 'Meghan Trainor', 'intl', 'pop', 1107076591, 2014),
  S('Rather Be', 'Clean Bandit', 'intl', 'pop', 742117652, 2014),
  S('BANG BANG BANG', 'BIGBANG', 'intl', 'kpop', 1314237014, 2015),
  S('Hotline Bling', 'Drake', 'intl', 'hiphop', 1440841730, 2015),
  S('TT', 'TWICE', 'intl', 'kpop', 1555396349, 2016),
  S('Starboy', 'The Weeknd', 'intl', 'hiphop', 1440870375, 2016),
  S("CAN'T STOP THE FEELING!", 'Justin Timberlake', 'intl', 'pop', 1110121977, 2016),
  S('Cheap Thrills', 'Sia', 'intl', 'pop', 1082506273, 2016),
  S('DNA', 'BTS', 'intl', 'kpop', 1598730623, 2017),
  S("Don't Wanna Cry", 'SEVENTEEN', 'intl', 'kpop', 1741447460, 2017),
  S('Believer', 'Imagine Dragons', 'intl', 'rock', 1411628233, 2017),
  S('Thunder', 'Imagine Dragons', 'intl', 'rock', 1411629089, 2017),
  S('rockstar', 'Post Malone', 'intl', 'hiphop', 1698404904, 2017),
  S('Attention', 'Charlie Puth', 'intl', 'pop', 1293229677, 2017),
  S('New Rules', 'Dua Lipa', 'intl', 'pop', 1228739609, 2017),
  S('HUMBLE.', 'Kendrick Lamar', 'intl', 'hiphop', 1440907873, 2017),
  S('DDU-DU DDU-DU', 'BLACKPINK', 'intl', 'kpop', 1398185834, 2018),
  S('What is Love?', 'TWICE', 'intl', 'kpop', 1555401611, 2018),
  S('SOLO', 'JENNIE', 'intl', 'kpop', 1441851654, 2018),
  S('Lucid Dreams', 'Juice WRLD', 'intl', 'hiphop', 1687712926, 2018),
  S('Shallow', 'Lady Gaga', 'intl', 'pop', 1434371887, 2018),
  S('Someone You Loved', 'Lewis Capaldi', 'intl', 'pop', 1536561036, 2018),
  S('lovely', 'Billie Eilish', 'intl', 'pop', 1381916691, 2018),
  S('Kill This Love', 'BLACKPINK', 'intl', 'kpop', 1458318149, 2019),
  S('FANCY', 'TWICE', 'intl', 'kpop', 1555390187, 2019),
  S('Psycho', 'Red Velvet', 'intl', 'kpop', 1491888506, 2019),
  S('DALLA DALLA', 'ITZY', 'intl', 'kpop', 1608248898, 2019),
  S('Boy With Luv', 'BTS', 'intl', 'kpop', 1599172208, 2019),
  S('Cruel Summer', 'Taylor Swift', 'intl', 'pop', 1468058171, 2019),
  S('Señorita', 'Shawn Mendes', 'intl', 'pop', 1468910018, 2019),
  S('Dance Monkey', 'Tones and I', 'intl', 'pop', 1475930045, 2019),
  S('Truth Hurts', 'Lizzo', 'intl', 'pop', 1498195354, 2019),
  S('How You Like That', 'BLACKPINK', 'intl', 'kpop', 1519364407, 2020),
  S("God's Menu", 'Stray Kids', 'intl', 'kpop', 1608251966, 2020),
  S('Say So', 'Doja Cat', 'intl', 'hiphop', 1486465101, 2020),
  S('Watermelon Sugar', 'Harry Styles', 'intl', 'pop', 1485802967, 2020),
  S('WANNABE', 'ITZY', 'intl', 'kpop', 1608253214, 2020),
  S('Next Level', 'aespa', 'intl', 'kpop', 1567326688, 2021),
  S('LALISA', 'LISA', 'intl', 'kpop', 1584313399, 2021),
  S('MONEY', 'LISA', 'intl', 'kpop', 1584313400, 2021),
  S('Butter', 'BTS', 'intl', 'kpop', 1627575769, 2021),
  S("Beggin'", 'Måneskin', 'intl', 'rock', 1320781379, 2021),
  S('Kiss Me More', 'Doja Cat', 'intl', 'hiphop', 1577637152, 2021),
  S('drivers license', 'Olivia Rodrigo', 'intl', 'pop', 1560735480, 2021),
  S('Bad Habits', 'Ed Sheeran', 'intl', 'pop', 1581087532, 2021),
  S('Pink Venom', 'BLACKPINK', 'intl', 'kpop', 1639063352, 2022),
  S('Hype Boy', 'NewJeans', 'intl', 'kpop', 1635469851, 2022),
  S('Ditto', 'NewJeans', 'intl', 'kpop', 1657231962, 2022),
  S('LOVE DIVE', 'IVE', 'intl', 'kpop', 1616804152, 2022),
  S('ANTIFRAGILE', 'LE SSERAFIM', 'intl', 'kpop', 1682502298, 2022),
  S('OMG', 'NewJeans', 'intl', 'kpop', 1659513445, 2023),
  S('Super Shy', 'NewJeans', 'intl', 'kpop', 1692686518, 2023),
  S('I AM', 'IVE', 'intl', 'kpop', 1680047366, 2023),
  S('Queencard', '(G)I-DLE', 'intl', 'kpop', 1802620989, 2023),
  S('Like Crazy', 'Jimin', 'intl', 'kpop', 1676947244, 2023),
  S('Cupid', 'FIFTY FIFTY', 'intl', 'kpop', 1762365714, 2023),
  S('Lovin On Me', 'Jack Harlow', 'intl', 'hiphop', 1715920580, 2023),
  S('greedy', 'Tate McRae', 'intl', 'pop', 1706942560, 2023),
  S('vampire', 'Olivia Rodrigo', 'intl', 'pop', 1694768031, 2023),
  S('Supernova', 'aespa', 'intl', 'kpop', 1745281749, 2024),
  S('Magnetic', 'ILLIT', 'intl', 'kpop', 1734500896, 2024),
  S('SHEESH', 'BABYMONSTER', 'intl', 'kpop', 1737962890, 2024),
  S('Espresso', 'Sabrina Carpenter', 'intl', 'pop', 1744253558, 2024),
  S('Please Please Please', 'Sabrina Carpenter', 'intl', 'pop', 1752767330, 2024),
  S('Good Luck, Babe!', 'Chappell Roan', 'intl', 'pop', 1737497080, 2024),
  S('LUNCH', 'Billie Eilish', 'intl', 'pop', 1739659140, 2024),
  S('like JENNIE', 'JENNIE', 'intl', 'kpop', 1800281048, 2025),
  S('Ordinary', 'Alex Warren', 'intl', 'pop', 1804419953, 2025),
  S('Manchild', 'Sabrina Carpenter', 'intl', 'pop', 1819377511, 2025),
];

/** A TikTok / teen hit, added 2026-12-07 (matched on Apple Music Thailand like the rest). */
const V = (...args: Parameters<typeof S>): Song => ({ ...S(...args), tiktok: true });

/** TikTok and teen hits, mostly 2019–2025 (plus older songs that went viral there). */
const TIKTOK: Song[] = [
  // Thai
  V('วาดไว้', 'BOWKYLION', 'th', 'pop', 1829231896),
  V('โต๊ะริม', 'NONT TANONT', 'th', 'pop', 1622714542),
  V('ลาลาลอย', 'THE TOYS', 'th', 'pop', 1829232231),
  V('แค่คุณ', 'Musketeers', 'th', 'pop', 1066211448),
  V('ห่อหมกฮวกไปฝากป้า', 'ลำเพลิน วงศกร', 'th', 'country', 1793184644),
  V('รักติดไซเรน', 'Ice Paris & PEARWAH', 'th', 'country', 1577034270),
  V('เลิกคุยทั้งอำเภอเพื่อเธอ', 'หลิน ไหมมัดใจซ่อนเชือน', 'th', 'country', 1457543019),
  V('ระยะทำใจ', 'Pondering', 'th', 'pop', 6815826904),
  V('ฉันมันเป็นใคร', 'Tilly Birds', 'th', 'pop', 1792751731),
  V('เจ้าของที่', 'Mirrr', 'th', 'hiphop', 1829228424),
  V('มูเตลู', 'PiXXiE', 'th', 'pop', 1872687412),
  V('Ghost', 'Jeff Satur', 'th', 'pop', 1724685427),
  V('พี่ชอบหนูที่สุดเลย', 'PONCHET', 'th', 'pop', 1871796186),
  V('คนไม่คุย', 'PROXIE', 'th', 'pop', 1839137951),
  V('Dum Dum', 'Jeff Satur', 'th', 'pop', 1676360181),
  V('ลืมไปแล้วว่าลืมยังไง', 'Jeff Satur', 'th', 'pop', 1644859514),
  V('ยินดีที่ไม่รู้จัก', '25 Hours', 'th', 'pop', 1793101999),
  V('ลูกอม', 'วัชราวลี', 'th', 'pop', 1138672132),
  V('ชอบตัวเองตอนอยู่กับเธอ', 'BILLKIN', 'th', 'pop', 1635564114),
  V('กีดกัน', 'BILLKIN', 'th', 'pop', 1577034184),
  V('รู้งี้เป็นแฟนกันตั้งนานแล้ว', 'BILLKIN & PP KRIT', 'th', 'pop', 1577033809),
  V('ลามปาม', 'BOWKYLION & Jeff Satur', 'th', 'pop', 1830402788),
  V('คิด(แต่ไม่)ถึง', 'Tilly Birds', 'th', 'pop', 1792753544),
  V('ล้มแชมป์', 'Tilly Birds & Polycat', 'th', 'pop', 1792747376),
  V('ไม่ให้ไป', 'Three Man Down', 'th', 'pop', 1792747238),
  V('เพลงรัก', 'Three Man Down', 'th', 'pop', 1792753683),
  V('ไอ้ต้าว', 'SPRITE', 'th', 'hiphop', 1540545530),
  V('บังอร', 'SPRITE', 'th', 'hiphop', 1573684006),
  V('ฉ่ำ (CHARM)', 'LYKN', 'th', 'pop', 1792747285),
  V('เกินต้าน', 'PiXXiE', 'th', 'pop', 1872685433),
  // International / K-pop
  V('Mantra', 'JENNIE', 'intl', 'kpop', 1772760254, 2024),
  V('toxic till the end', 'ROSÉ', 'intl', 'kpop', 1771105929, 2024),
  V('Who', 'Jimin', 'intl', 'kpop', 1751773093, 2024),
  V('Standing Next to You', 'Jung Kook', 'intl', 'kpop', 1709554997, 2023),
  V('How Sweet', 'NewJeans', 'intl', 'kpop', 1744448416, 2024),
  V('After LIKE', 'IVE', 'intl', 'kpop', 1639416903, 2022),
  V('Shut Down', 'BLACKPINK', 'intl', 'kpop', 1644020440, 2022),
  V('Tomboy', '(G)I-DLE', 'intl', 'kpop', 1802621240, 2022),
  V('CRAZY', 'LE SSERAFIM', 'intl', 'kpop', 1763658321, 2024),
  V('Whiplash', 'aespa', 'intl', 'kpop', 1772644601, 2024),
  V('Spicy', 'aespa', 'intl', 'kpop', 1890393511, 2023),
  V('Sticky', 'KISS OF LIFE', 'intl', 'kpop', 1753900853, 2024),
  V('DRIP', 'BABYMONSTER', 'intl', 'kpop', 1773262055, 2024),
  V('Gnarly', 'KATSEYE', 'intl', 'pop', 1809020562, 2025),
  V('Gabriela', 'KATSEYE', 'intl', 'pop', 1811464273, 2025),
  V('Golden', 'HUNTR/X (KPop Demon Hunters)', 'intl', 'kpop', 1867521421, 2025),
  V('Your Idol', 'Saja Boys (KPop Demon Hunters)', 'intl', 'kpop', 1820264156, 2025),
  V('Love wins all', 'IU', 'intl', 'kpop', 1726888402, 2024),
  V('MONTERO', 'Lil Nas X', 'intl', 'hiphop', 1559318719, 2021),
  V('Paint The Town Red', 'Doja Cat', 'intl', 'hiphop', 1705257405, 2023),
  V('Savage Love', 'Jawsh 685 & Jason Derulo', 'intl', 'pop', 1517698089, 2020),
  V('Laxed (Siren Beat)', 'Jawsh 685', 'intl', 'hiphop', 1511241211, 2020),
  V('Supalonely', 'BENEE', 'intl', 'pop', 1486925302, 2020),
  V('Roses', 'SAINt JHN', 'intl', 'hiphop', 1711846986, 2019),
  V('Mood', '24kGoldn', 'intl', 'hiphop', 1559066401, 2020),
  V('Houdini', 'Dua Lipa', 'intl', 'pop', 1714502827, 2023),
  V('Dance The Night', 'Dua Lipa', 'intl', 'pop', 1689238922, 2023),
  V('Running Up That Hill', 'Kate Bush', 'intl', 'pop', 1675560578, 2022),
  V('About Damn Time', 'Lizzo', 'intl', 'pop', 1619135106, 2022),
  V('Unholy', 'Sam Smith & Kim Petras', 'intl', 'pop', 1680907765, 2022),
  V('Bloody Mary', 'Lady Gaga', 'intl', 'pop', 1440857734, 2022),
  V('Abracadabra', 'Lady Gaga', 'intl', 'pop', 1792667005, 2025),
  V('Calm Down', 'Rema', 'intl', 'pop', 1614063459, 2023),
  V('Water', 'Tyla', 'intl', 'pop', 1699082734, 2023),
  V('Sweater Weather', 'The Neighbourhood', 'intl', 'rock', 1682584224, 2013),
  V('Little Dark Age', 'MGMT', 'intl', 'rock', 1334814531, 2018),
  V('Daylight', 'David Kushner', 'intl', 'pop', 1796004433, 2023),
  V('Glimpse of Us', 'Joji', 'intl', 'pop', 1776741889, 2022),
  V('Until I Found You', 'Stephen Sanchez', 'intl', 'pop', 1581702085, 2022),
  V('Sure Thing', 'Miguel', 'intl', 'hiphop', 439618071, 2010),
  V('Apocalypse', 'Cigarettes After Sex', 'intl', 'rock', 1217977755, 2017),
  V('I Wanna Be Yours', 'Arctic Monkeys', 'intl', 'rock', 663098065, 2013),
  V('505', 'Arctic Monkeys', 'intl', 'rock', 251127052, 2007),
  V('Dandelions', 'Ruth B.', 'intl', 'pop', 1219506529, 2017),
  V('Into Your Arms', 'Witt Lowry', 'intl', 'hiphop', 1390134105, 2017),
  V('Sunroof', 'Nicky Youre & Dazy', 'intl', 'pop', 1689433299, 2022),
  V('Bad Habit', 'Steve Lacy', 'intl', 'hiphop', 6788150545, 2022),
  V('Golden Hour', 'JVKE', 'intl', 'pop', 1631223935, 2022),
  V('Made You Look', 'Meghan Trainor', 'intl', 'pop', 1630437329, 2022),
  V('Lil Boo Thang', 'Paul Russell', 'intl', 'pop', 1702576701, 2023),
  V('Stargazing', 'Myles Smith', 'intl', 'pop', 1742275653, 2024),
  V('Too Sweet', 'Hozier', 'intl', 'pop', 1738512902, 2024),
  V('End of Beginning', 'Djo', 'intl', 'rock', 1740299854, 2024),
  V('Feather', 'Sabrina Carpenter', 'intl', 'pop', 1677892279, 2023),
  V('Taste', 'Sabrina Carpenter', 'intl', 'pop', 1795512308, 2024),
  V("we can't be friends (wait for your love)", 'Ariana Grande', 'intl', 'pop', 1735162206, 2024),
  V('What Was I Made For?', 'Billie Eilish', 'intl', 'pop', 1696819855, 2023),
  V('HOT TO GO!', 'Chappell Roan', 'intl', 'pop', 1698723221, 2024),
  V('Pink Pony Club', 'Chappell Roan', 'intl', 'pop', 1675173768, 2025),
  V('Million Dollar Baby', 'Tommy Richman', 'intl', 'hiphop', 1778258695, 2024),
  V("That's So True", 'Gracie Abrams', 'intl', 'pop', 1775581103, 2025),
  V('Messy', 'Lola Young', 'intl', 'pop', 1746042186, 2025),
  V('Peaches', 'Justin Bieber', 'intl', 'pop', 1556170101, 2021),
  V('Leave The Door Open', 'Silk Sonic', 'intl', 'hiphop', 1612867242, 2021),
  V('Snooze', 'SZA', 'intl', 'hiphop', 1658650499, 2023),
  V('Ella Baila Sola', 'Eslabon Armado & Peso Pluma', 'intl', 'pop', 1677446410, 2023),
  V('Tattoo', 'Loreen', 'intl', 'pop', 1672056675, 2023),
  V('Seven', 'Jung Kook & Latto', 'intl', 'kpop', 1709555102, 2023),
  V('Soda Pop', 'Saja Boys (KPop Demon Hunters)', 'intl', 'kpop', 1820264147, 2025),
  V('Pretty Little Baby', 'Connie Francis', 'intl', 'pop', 1645556889, 1962),
  V('Another Love', 'Tom Odell', 'intl', 'pop', 1064992880, 2013),
  V('Somewhere Only We Know', 'Keane', 'intl', 'rock', 1440798037, 2004),
  V('Saturn', 'SZA', 'intl', 'hiphop', 1732348414, 2024),
  // Trap / plugnb / hip-hop (Thai and international, clean versions)
  V('เศร้าก็โทรมา', 'SARAN ft. NO-N-ON & Sonofo', 'th', 'hiphop', 1450499651),
  V('อะไรฉันก็ยอม', 'SARAN', 'th', 'hiphop', 1576958519),
  V('GOLOGOSO', 'SARAN ft. DIAMOND MQT & JONIN', 'th', 'hiphop', 1589208060),
  V('จำเลยรัก', 'F.HERO ft. Txrbo', 'th', 'hiphop', 1829217006),
  V('เสือสิ้นลาย', 'F.HERO ft. YOUNGOHM, P-HOT & Fymme', 'th', 'hiphop', 1829217321),
  V('Mirror Mirror', 'F.HERO & MILLI ft. Changbin', 'th', 'hiphop', 1590513969),
  V('จำเก่ง', 'F.HERO ft. Tilly Birds', 'th', 'hiphop', 1829958971),
  V('เอาดีดีดิ', 'URBOYTJ ft. Twopee', 'th', 'hiphop', 1136154136),
  V('เค้าก่อน', 'URBOYTJ', 'th', 'hiphop', 1089850749),
  V('อย่าหายไปไหนอีกเลย', 'Twopee Southside', 'th', 'hiphop', 1476344372),
  V('รู้ทั้งรู้', 'OG-ANIC', 'th', 'hiphop', 1410138150),
  V('หลอก', 'NICECNX', 'th', 'hiphop', 1441392662),
  V('ปิ้ว ปิ้ว', 'SPRITE & GUYGEEGEE', 'th', 'hiphop', 1595550354),
  V('BAD', 'SPRITE ft. SARAN & DIAMOND MQT', 'th', 'hiphop', 1690533449),
  V('แฟนใหม่หน้าคุ้น', 'Maiyarap ft. MILLI', 'th', 'hiphop', 1779813626),
  V("I'M SAD", 'Maiyarap ft. Stickyrice Killah', 'th', 'hiphop', 1779812678),
  V('รักได้ป่าว', 'GAVIN:D ft. PUI, VARINZ, NONNY9, Z TRIP & MITEENNN', 'th', 'hiphop', 1491661837),
  V('ROR T MT', 'GAVIN:D ft. 1Mill', 'th', 'hiphop', 1485699158),
  V('UFO', 'YOUNGGU ft. YOUNGOHM, M-Flow, Doper & Sonofo', 'th', 'hiphop', 1396075951),
  V('โตมาดี', 'KANGSOMKS ft. Cdgt', 'th', 'hiphop', 1479175805),
  V('เอ็นดู', 'VARINZ, Z TRIP & Kanom ft. PONCHET & NONNY9', 'th', 'hiphop', 1871652341),
  V('Me Tung', 'YOUNGOHM ft. Sonofo & Young Bong', 'th', 'hiphop', 1332004385),
  V('FE!N', 'Travis Scott ft. Playboi Carti', 'intl', 'hiphop', 1708274783, 2023),
  V('BUTTERFLY EFFECT', 'Travis Scott', 'intl', 'hiphop', 1421243623, 2018),
  V('Just Wanna Rock', 'Lil Uzi Vert', 'intl', 'hiphop', 1650201274, 2022),
  V("Creepin'", 'Metro Boomin, The Weeknd & 21 Savage', 'intl', 'hiphop', 1657584259, 2022),
  V('Calling', 'Metro Boomin, Swae Lee & NAV', 'intl', 'hiphop', 1690685617, 2023),
  V('Am I Dreaming', 'Metro Boomin, A$AP Rocky & Roisee', 'intl', 'hiphop', 1690685353, 2023),
  V('500lbs', 'Lil Tecca', 'intl', 'hiphop', 1697372045, 2023),
  V('No Idea', 'Don Toliver', 'intl', 'hiphop', 1502319171, 2020),
  V('Rich Flex', 'Drake & 21 Savage', 'intl', 'hiphop', 1653012565, 2022),
  V('Not Like Us', 'Kendrick Lamar', 'intl', 'hiphop', 1781353929, 2024),
  V('overseas', 'Ken Carson', 'intl', 'hiphop', 1739186207, 2024),
  V('Timeless', 'The Weeknd & Playboi Carti', 'intl', 'hiphop', 1770393194, 2024),
  V('Miss The Rage', 'Trippie Redd & Playboi Carti', 'intl', 'hiphop', 1711601134, 2021),
  V('BAND4BAND', 'Central Cee & Lil Baby', 'intl', 'hiphop', 1749412138, 2024),
  // Thai plugg / plugnb scene (Yungtarr, spingy, SURIYA MQT, CDGUNTEE and friends)
  V('มีร่มให้ยืม', 'Yungtarr', 'th', 'hiphop', 1696590377),
  V('รบกวนไปไหม', 'Yungtarr', 'th', 'hiphop', 1702129072),
  V('วิคตอเรีย', 'Yungtarr', 'th', 'hiphop', 6824993194),
  V('แฟนจ๋า', 'SURIYA MQT & Yungtarr', 'th', 'hiphop', 6823068392),
  V('บักหำน้อย', 'CDGUNTEE, Sirpoppa & GUYGEEGEE ft. Yungtarr', 'th', 'hiphop', 1834644842),
  V('PHOM BLONDE', 'spingy, Stickyrice Killah & Yungtarr', 'th', 'hiphop', 1851417595),
  V('SEE THROUGH', 'spingy ft. YUNGTARR', 'th', 'hiphop', 1826055736),
  V('MOVE', 'FLUKIE ft. YUNGTARR', 'th', 'hiphop', 1826958029),
  V('White Goyard', 'AKITO ft. Yungtarr', 'th', 'hiphop', 1816878756),
  V('นอนก่อนเลย', 'spingy', 'th', 'hiphop', 1772096294),
  V('Normal Gal', 'spingy ft. Stickyrice Killah', 'th', 'hiphop', 1760410691),
  V('ในวันที่ไม่มีผม…', 'spingy ft. Stickyrice Killah', 'th', 'hiphop', 1817380419),
  V('Bleach me', 'spingy', 'th', 'hiphop', 1743232037),
  V('หนุ่มบ้านนอก', 'SURIYA MQT', 'th', 'hiphop', 1871992798),
  V('1 OF 1', 'SURIYA MQT', 'th', 'hiphop', 1821195458),
  V('BU', 'SURIYA MQT & P6ICK', 'th', 'hiphop', 1837335637),
  V('หนุ่มเมกา', 'P6ICK & SURIYA MQT ft. Sexski', 'th', 'hiphop', 1855833855),
  V('สวรรค์ นรก', 'P6ICK ft. SUMDONG', 'th', 'hiphop', 1670622978),
  V('ชิซุกะ', 'CDGUNTEE', 'th', 'hiphop', 1696246454),
  V('BUTTERFLY', 'CDGUNTEE', 'th', 'hiphop', 1653770750),
  V('ใจบาง', 'Sirpoppa ft. KS & CDGUNTEE', 'th', 'hiphop', 1440459277),
  V('ระยะหัวใจ', 'FLUKIE', 'th', 'hiphop', 1610931230),
  V('CURSE (รักใครไม่เป็น)', 'Z9 ft. 2K & SARAN', 'th', 'hiphop', 1789520073),
  V('Dara', 'Jayrun', 'th', 'hiphop', 1829897948),
  V('กอดกัน', 'K6Y ft. LAZYLOXY & Jayrun', 'th', 'hiphop', 1575838223),
  V('FIRST TIME', 'ELMA$ & YUNGWE1R', 'th', 'hiphop', 1676410589),
  V('พยากรณ์', 'Skeechy ft. Stickyrice Killah', 'th', 'hiphop', 1651356263),
  V('ทิ้งระยะห่าง', 'KANDIKEV ft. StickyRice Killah', 'th', 'hiphop', 1522786164),
];

/** Songs already in the catalogue above that are also TikTok / teen hits. */
const ALSO_TIKTOK = new Set<number>([
  1793089546, // ทรงอย่างแบด
  1792752632, // ฝนตกไหม
  1829232175, // ลงใจ
  1792755131, // ถ้าเราเจอกันอีก
  1792753812, // เพื่อนเล่น ไม่เล่นเพื่อน
  1793013554, // นะหน้าทอง
  1319442143, // คุกกี้เสี่ยงทาย
  1830150038, // ก่อนฤดูฝน
  948365566, // ใจความสำคัญ
  1792756076, // ภาพจำ
  1836152468, // ทักครับ
  1776762387, // ดาวหางฮัลเลย์
  1793377106, // ไม่เคย
  1584313399, // Lalisa
  1584313400, // Money
  1698404904, // Rockstar
  1627575419, // Dynamite
  1627575769, // Butter
  1635469851, // Hype Boy
  1657231962, // Ditto
  1616804152, // Love Dive
  1639063352, // Pink Venom
  1519364407, // How You Like That
  170147030, // JUMP
  1682502298, // ANTIFRAGILE
  1567326688, // Next Level
  1456313177, // Old Town Road
  1486465101, // Say So
  1577637152, // Kiss Me More
  1475930045, // Dance Monkey
  1560735480, // drivers license
  1560735856, // good 4 u
  1552269073, // Levitating
  1574968888, // STAY
  1606896972, // Heat Waves
  1615585008, // As It Was
  1468058171, // Cruel Summer
  1485802967, // Watermelon Sugar
  1505683988, // Blinding Lights
  1744253558, // Espresso
  1762656732, // Die With A Smile
  1771105935, // APT.
  1800281048, // like JENNIE
  1692686518, // Super Shy
  1762365714, // Cupid
  1734500896, // Magnetic
  1702906535, // Flowers
  1706942560, // greedy
  1694768031, // vampire
  1739659142, // BIRDS OF A FEATHER
  1724488124, // Beautiful Things
  1804419953, // Ordinary
  1819377511, // Manchild
  1657869393, // Kill Bill
  1691699836, // Lose Control
  1811448568, // A Bar Song (Tipsy)
  1844797799, // นครดารา
  1802203640, // STUNNER
  1684982165, // แค่เธอ (Why Don't You Stay)
  1829905640, // ที่คั่นหนังสือ
  1861522255, // ลบไม่ได้ช่วยให้ลืม
]);

/** A 2005–2015 hit, when Gen Z were kids (added 2026-12-07). */
const G = (...args: Parameters<typeof S>): Song => ({ ...S(...args), genz: true });

/** Gen Z childhood hits: Disney, Bieber / 1D era pop, 2nd-gen K-pop and Thai 2005–2015. */
const GENZ: Song[] = [
  // Thai
  G('รักเธอทั้งหมดของหัวใจ', 'Pause', 'th', 'pop', 1021186407),
  G('ฤดูที่ฉันเหงา', 'Flure', 'th', 'rock', 1291372562),
  G('ห่างไกลเหลือเกิน', 'บอย โกสิยพงษ์ ft. ป๊อด โมเดิร์นด็อก', 'th', 'pop', 1289328447),
  G('ทนไม่ไหว', 'Big Ass', 'th', 'pop', 1792749653),
  G('เสียดาย', 'Bodyslam', 'th', 'rock', 1793191488),
  G('ใจ...กลางเมือง', 'Labanoon', 'th', 'pop', 1793245551),
  G('ยิ่งรู้ยิ่งไม่เข้าใจ', 'Bodyslam', 'th', 'pop', 1792753332),
  G('ปล่อย', 'ป๊อบ ปองกูล', 'th', 'pop', 1792748127),
  G('เหนื่อยไหมหัวใจ', 'Retrospect', 'th', 'pop', 1793143261),
  G('ใครคนนั้น', 'Bedroom Audio', 'th', 'pop', 1685270865),
  // International / K-pop / Disney
  G('Baby', 'Justin Bieber ft. Ludacris', 'intl', 'pop', 1440803626, 2010),
  G('One Time', 'Justin Bieber', 'intl', 'pop', 1440802986, 2009),
  G('Never Say Never', 'Justin Bieber', 'intl', 'pop', 1440802980, 2010),
  G('Boyfriend', 'Justin Bieber', 'intl', 'pop', 1440650857, 2012),
  G('What Do You Mean?', 'Justin Bieber', 'intl', 'pop', 1440829606, 2015),
  G('What Makes You Beautiful', 'One Direction', 'intl', 'pop', 505055781, 2011),
  G('Story of My Life', 'One Direction', 'intl', 'pop', 695318302, 2013),
  G('Best Song Ever', 'One Direction', 'intl', 'pop', 695318301, 2013),
  G('Party in the U.S.A.', 'Miley Cyrus', 'intl', 'pop', 1445007713, 2009),
  G('Wrecking Ball', 'Miley Cyrus', 'intl', 'pop', 904438781, 2013),
  G('The Climb', 'Miley Cyrus', 'intl', 'pop', 1440632860, 2009),
  G('The Best of Both Worlds', 'Hannah Montana', 'intl', 'pop', 1440778789, 2006),
  G("Nobody's Perfect", 'Hannah Montana', 'intl', 'pop', 1549934929, 2007),
  G("We're All In This Together", 'High School Musical Cast', 'intl', 'pop', 1440747354, 2006),
  G('This Is Me', 'Demi Lovato & Joe Jonas', 'intl', 'pop', 1440657006, 2008),
  G('Let It Go', 'Idina Menzel', 'intl', 'pop', 1440618281, 2013),
  G('Do You Want to Build a Snowman?', 'Frozen Cast', 'intl', 'pop', 1440825499, 2013),
  G('Love You Like a Love Song', 'Selena Gomez & The Scene', 'intl', 'pop', 1440619218, 2011),
  G('Naturally', 'Selena Gomez & The Scene', 'intl', 'pop', 1440638661, 2009),
  G('Girlfriend', 'Avril Lavigne', 'intl', 'pop', 356980430, 2007),
  G('What the Hell', 'Avril Lavigne', 'intl', 'pop', 532458095, 2011),
  G('Hot N Cold', 'Katy Perry', 'intl', 'pop', 715733797, 2008),
  G('Teenage Dream', 'Katy Perry', 'intl', 'pop', 1013032937, 2010),
  G('Last Friday Night (T.G.I.F.)', 'Katy Perry', 'intl', 'pop', 716341130, 2011),
  G('Just Dance', "Lady Gaga ft. Colby O'Donis", 'intl', 'pop', 1476727861, 2008),
  G('Telephone', 'Lady Gaga ft. Beyoncé', 'intl', 'pop', 1476727675, 2010),
  G('Born This Way', 'Lady Gaga', 'intl', 'pop', 1440824264, 2011),
  G("Wavin' Flag", "K'naan", 'intl', 'pop', 1442772599, 2010),
  G('Whatcha Say', 'Jason Derulo', 'intl', 'pop', 353554372, 2009),
  G("Ridin' Solo", 'Jason Derulo', 'intl', 'pop', 1524097129, 2010),
  G('Like a G6', 'Far East Movement', 'intl', 'hiphop', 1443121533, 2010),
  G('Airplanes', 'B.o.B ft. Hayley Williams', 'intl', 'hiphop', 367377663, 2010),
  G("Nothin' on You", 'B.o.B ft. Bruno Mars', 'intl', 'hiphop', 367377661, 2010),
  G('Price Tag', 'Jessie J ft. B.o.B', 'intl', 'pop', 1440719543, 2011),
  G('The Lazy Song', 'Bruno Mars', 'intl', 'pop', 578054247, 2011),
  G('Only Girl (In the World)', 'Rihanna', 'intl', 'pop', 1440808179, 2010),
  G('We Found Love', 'Rihanna ft. Calvin Harris', 'intl', 'pop', 1443062143, 2011),
  G('Give Me Everything', 'Pitbull ft. Ne-Yo, Afrojack & Nayer', 'intl', 'hiphop', 443232565, 2011),
  G('Timber', 'Pitbull ft. Kesha', 'intl', 'hiphop', 721686248, 2013),
  G('Good Feeling', 'Flo Rida', 'intl', 'hiphop', 631801054, 2011),
  G('Whistle', 'Flo Rida', 'intl', 'hiphop', 631801049, 2012),
  G('Titanium', 'David Guetta ft. Sia', 'intl', 'pop', 726390516, 2011),
  G('The Fox (What Does the Fox Say?)', 'Ylvis', 'intl', 'pop', 690233856, 2013),
  G('Lean On', 'Major Lazer & DJ Snake ft. MØ', 'intl', 'pop', 1694819214, 2015),
  G('Shut Up and Dance', 'WALK THE MOON', 'intl', 'rock', 961298418, 2015),
  G('Watch Me (Whip / Nae Nae)', 'Silentó', 'intl', 'hiphop', 1445036897, 2015),
  G('You Belong with Me', 'Taylor Swift', 'intl', 'country', 1440670795, 2009),
  G('Love Me Like You Do', 'Ellie Goulding', 'intl', 'pop', 1442846232, 2015),
  G('Pumped Up Kicks', 'Foster the People', 'intl', 'rock', 435761212, 2011),
  G('Animals', 'Maroon 5', 'intl', 'pop', 1422651844, 2014),
  G('Genie', "Girls' Generation", 'intl', 'kpop', 1440660437, 2009),
  G('Nobody', 'Wonder Girls', 'intl', 'kpop', 1699171680, 2008),
  G('Tell Me', 'Wonder Girls', 'intl', 'kpop', 1698697000, 2007),
  G('I Am the Best', '2NE1', 'intl', 'kpop', 1445168940, 2011),
  G('Fire', '2NE1', 'intl', 'kpop', 1339060468, 2009),
  G('Sorry, Sorry', 'Super Junior', 'intl', 'kpop', 854890251, 2009),
  G('Mr. Simple', 'Super Junior', 'intl', 'kpop', 854896138, 2011),
  G('Haru Haru', 'BIGBANG', 'intl', 'kpop', 1346470976, 2008),
  G('Ring Ding Dong', 'SHINee', 'intl', 'kpop', 854916106, 2009),
  G('Roly-Poly', 'T-ara', 'intl', 'kpop', 1804698378, 2011),
  G('Bad Girl Good Girl', 'miss A', 'intl', 'kpop', 1698413099, 2010),
  G('Overdose', 'EXO-K', 'intl', 'kpop', 874164828, 2014),
  G('Like Ooh-Ahh', 'TWICE', 'intl', 'kpop', 1555401293, 2015),
];

/** Thai songs already in the catalogue that were hits in 2005–2015 (Thai songs carry no year). */
const ALSO_GENZ = new Set<number>([
  1792747897, // ซ่อนกลิ่น
  1792752842, // ความเชื่อ
  1792752835, // ยาพิษ
  1793624673, // เรือเล็กควรออกจากฝั่ง
  1792749728, // ขอบฟ้า
  1792752792, // คราม
  1021308253, // งมงาย
  1792753218, // เล่นของสูง
  1792753494, // ปากดี
  1793129966, // สิ่งของ
  1685271016, // ไม่บอกเธอ
  1793458397, // ไกลแค่ไหน คือ ใกล้
  1793075510, // คำถามซึ่งไร้คนตอบ
  1792752169, // คู่ชีวิต
  1219179091, // เวลาเธอยิ้ม
  1793309811, // แพ้ทาง
  1792753950, // ภูมิแพ้กรุงเทพ
  1793330679, // ขอใจเธอแลกเบอร์โทร
  1793455056, // คาเฟอีน
  1793075504, // เรื่องที่ขอ
  1793074289, // ไม่อยู่ในชีวิตแต่อยู่ในหัวใจ
  555751316, // ทุกอย่าง
  6763197200, // ฉันมาบอกว่า
  1792747349, // สลักจิต
  1793075235, // แตกต่างเหมือนกัน
  1792753461, // ขอบคุณที่รักกัน
  1793089143, // หลับข้ามวัน
  1792747922, // ไม่เดียงสา
  1792752798, // แสงสุดท้าย
  1793624677, // ชีวิตยังคงสวยงาม
  1792752838, // ความรักทำให้คนตาบอด
  1793128005, // ไม่ใช่แฟนทำแทนไม่ได้
  1793210176, // ซังได้ซังแล้ว
  1793073611, // คำยินดี
  1793467411, // ตรงนั้นคือหน้าที่ ตรงนี้คือหัวใจ
  1793010582, // กอด
]);

/**
 * Hits of 2026, added 2026-12-22 (year = the year they were hits, so some came out in
 * late 2025). International: Billboard Year-End Hot 100 of 2026 (Christmas songs left
 * out), TikTok's 2026 top global songs and Spotify Wrapped 2026 Thailand's top
 * international songs. Thai: Spotify Wrapped 2026 Thailand (top songs, top local
 * songs, genre winners, top albums) plus songs that passed 10 million YouTube views
 * fastest in 2026. Matched on Apple Music Thailand like the rest, each with a preview.
 */
const N = (...args: Parameters<typeof S>): Song => ({ ...S(...args), fresh: true });
const NT = (...args: Parameters<typeof S>): Song => ({ ...N(...args), tiktok: true });

const FRESH: Song[] = [
  // ── Thai ──
  N('กลัวว่าฉันจะไม่เสียใจ (Fear)', 'PURPEECH', 'th', 'pop', 1803381114, 2026),
  NT('ดาวตก (Wish)', 'WANYAi ft. Z9', 'th', 'pop', 6806216615, 2026),
  N('Living Death', 'PUN', 'th', 'pop', 1801128046, 2026),
  N('ฝากให้เขารัก', "Yes'sir Days", 'th', 'pop', 1822223781, 2026),
  N('กลัวความเสียใจ', 'Saran ft. Pearpilincys', 'th', 'hiphop', 1860003749, 2026),
  N('แก้บน', 'ก้านตอง ทุ่งเงิน', 'th', 'country', 1834961335, 2026),
  N('ใจฉันตามเธอไป', 'YOUNGOHM', 'th', 'hiphop', 1844797800, 2026),
  N('Benz ดำ', 'YOUNGOHM', 'th', 'hiphop', 1844797576, 2026),
  NT('ไม่ได้เลวขนาดนั้น', 'PORZAX', 'th', 'pop', 6811966461, 2026),
  NT('แอ๊ดคาราบาว', 'GUNNER ft. YOUNGGU', 'th', 'hiphop', 6821884240, 2026),
  // ── International ──
  N("Choosin' Texas", 'Ella Langley', 'intl', 'country', 1844932150, 2026),
  N('Man I Need', 'Olivia Dean', 'intl', 'pop', 1817609509, 2026),
  N('I Just Might', 'Bruno Mars', 'intl', 'pop', 1866732800, 2026),
  N('So Easy (To Fall In Love)', 'Olivia Dean', 'intl', 'pop', 1817609507, 2026),
  N('The Fate of Ophelia', 'Taylor Swift', 'intl', 'pop', 1842897454, 2026),
  N('Dracula', 'Tame Impala & JENNIE', 'intl', 'pop', 1842444457, 2026),
  N('Be Her', 'Ella Langley', 'intl', 'country', 1869436845, 2026),
  N('Folded', 'Kehlani', 'intl', 'hiphop', 1885055409, 2026),
  N('Opalite', 'Taylor Swift', 'intl', 'pop', 1843998672, 2026),
  N('Risk It All', 'Bruno Mars', 'intl', 'pop', 1866732797, 2026),
  N('drop dead', 'Olivia Rodrigo', 'intl', 'pop', 1889992113, 2026),
  N('Stateside', 'PinkPantheress & Zara Larsson', 'intl', 'pop', 1843595808, 2026),
  N('Midnight Sun', 'Zara Larsson', 'intl', 'pop', 1817499251, 2026),
  N('Janice STFU', 'Drake', 'intl', 'hiphop', 6769649576, 2026),
  NT('Babydoll', 'Dominic Fike', 'intl', 'pop', 1438243880, 2026),
  NT('hate that i made you love me', 'Ariana Grande', 'intl', 'pop', 6763656725, 2026),
  NT('back to friends', 'sombr', 'intl', 'rock', 1786481197, 2026),
  N('Earrings', 'Malcolm Todd', 'intl', 'pop', 1738257931, 2026),
  N('WHERE IS MY HUSBAND!', 'RAYE', 'intl', 'pop', 1838737598, 2026),
  N('YUKON', 'Justin Bieber', 'intl', 'pop', 1825994651, 2026),
  N('stupid song', 'Olivia Rodrigo', 'intl', 'pop', 1889992115, 2026),
  N('The Great Divide', 'Noah Kahan', 'intl', 'rock', 1872241462, 2026),
  N('SWIM', 'BTS', 'intl', 'kpop', 1868482073, 2026),
  N('American Girls', 'Harry Styles', 'intl', 'pop', 1870984036, 2026),
  N('TIT FOR TAT', 'Tate McRae', 'intl', 'pop', 1854871778, 2026),
  NT('Raindance', 'Dave & Tems', 'intl', 'hiphop', 1847992612, 2026),
  N('When Did You Get Hot?', 'Sabrina Carpenter', 'intl', 'pop', 1865855014, 2026),
  N('Dai Dai', 'Shakira & Burna Boy', 'intl', 'pop', 6768469976, 2026),
  N('Beat It Up', 'NCT DREAM', 'intl', 'kpop', 1849135854, 2026),
  N('BOTH SIDES', 'NCT JNJM', 'intl', 'kpop', 1875871528, 2026),
  N('Rockstar', 'LISA', 'intl', 'kpop', 1799316832, 2026),
  NT('REDRED', 'CORTIS', 'intl', 'kpop', 1887671067, 2026),
  N('FEVER DREAM', 'Alex Warren', 'intl', 'pop', 1879983789, 2026),
  N('Mr. Know It All', 'Teddy Swims', 'intl', 'pop', 1889387207, 2026),
  N('Hit the Wall', 'Gracie Abrams', 'intl', 'pop', 6766750846, 2026),
  N('Homewrecker', 'sombr', 'intl', 'rock', 1871595253, 2026),
];

export const SONGS: readonly Song[] = [
  ...CATALOGUE.map((s) => ({
    ...s,
    ...(ALSO_TIKTOK.has(s.itunes) ? { tiktok: true } : {}),
    ...(ALSO_GENZ.has(s.itunes) ? { genz: true } : {}),
  })),
  ...TIKTOK,
  ...GENZ,
  ...FRESH,
];

/** A Gen Z childhood hit: flagged, or an international chart hit of 2005–2015. */
export function isGenZ(s: Song): boolean {
  return !!s.genz || (s.year !== undefined && s.year >= 2005 && s.year <= 2015);
}

/** Songs matching a language and a genre (see songCategories.ts). */
export function songsIn(lang: SongLang, genre: SongGenre): Song[] {
  return SONGS.filter(
    (s) =>
      (lang === 'mix' || s.lang === lang) &&
      (genre === 'all' ||
        (genre === 'new'
          ? !!s.fresh
          : genre === 'tiktok'
            ? !!s.tiktok
            : genre === 'genz'
              ? isGenZ(s)
              : s.genre === genre)),
  );
}

/** Enough for a full game without repeats and for four multiple-choice answers. */
export const MIN_POOL = 20;

/**
 * The pool for a game. When a combination is too small (Thai K-pop, say), the genre
 * wins over the language; unknown values mean everything.
 */
export function songPool(lang: string | undefined, genre: string | undefined = 'all'): Song[] {
  const l = (SONG_LANGS as readonly string[]).includes(lang ?? '') ? (lang as SongLang) : 'mix';
  const g = (SONG_GENRES as readonly string[]).includes(genre ?? '') ? (genre as SongGenre) : 'all';
  for (const [a, b] of [
    [l, g],
    ['mix', g],
    [l, 'all'],
  ] as const) {
    const pool = songsIn(a, b);
    if (pool.length >= MIN_POOL) return pool;
  }
  return [...SONGS];
}
