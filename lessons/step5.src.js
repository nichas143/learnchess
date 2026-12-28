// Step 5, in two parts. Original texts and positions (many found with tools/, all checked by steps.js).
// The basic rook endings and the pawn breakthrough are well-known textbook positions.
const M=(fen,key,ask,hint,why,x={})=>({type:'move',fen,key,ask,hint,why,...x});
const T=(h,p,fen,x={})=>({type:'read',h,p,fen,...x});
const S=(fen,goal,ask,hint,why,x={})=>({type:'sq',fen,goal,ask,hint,why,...x});
const P=(fen,ask,options,a,hint,why,x={})=>({type:'pick',fen,ask,options,a,hint,why,...x});
const two={two:1},black={two:1,black:1},E={end:1};
const M2='Mate in two. Play both moves.',M3='Mate in three. Play all three moves.',W='Win material. Play both moves.',ONE='Only one move wins. Find it.',HOLD='Only one move holds the draw. Find it.';
const A='5A: Tactics and attack',B='5B: Strategy and endings';
module.exports=[
{id:'timewar',part:A,title:'Time or material',about:'When speed is worth a pawn',keys:['Time means moves. A piece at home does nothing yet.','An advantage in time runs out. An extra pawn stays. So the side with more time has to act.','If you are ahead in material and behind in time, give something back to finish your development.'],items:[
M('rnbqk2r/ppp2ppp/3b4/8/2B1n3/5N2/PPP2PPP/RNBQR1K1 w kq','Rxe4','Try first. The black king has not castled yet. Use that.','Which line leads to the king?','The rook takes with check, so Black never gets the time to protect the knight by castling.',{first:1}),
T('Count the moves','Count how many moves each side has used well: pieces out, castled, rooks on open lines. Three moves more is often worth a pawn, but only if lines are open and you attack at once.','r1b1kb1r/pppp1ppp/2n5/4q3/2B5/8/PPP2PPP/RNBQR1K1 w kq',{marks:['e8','e5']}),
M('r1b1kb1r/pppp1ppp/2n5/4q3/2B5/8/PPP2PPP/RNBQR1K1 w kq','Rxe5','Black went out with the queen too early. Punish it.','Look along the e-file.','The queen stands in front of her king on an open file.'),
P('rnbqkb1r/ppp2ppp/5n2/8/2B5/2N2N2/PP3PPP/R1BQ1RK1 b kq','Black is ahead in material and behind in development. What is the best way to think?',['Bring the king to safety, even if it costs a pawn','Take more pawns','Trade nothing and wait'],0,'What does White need for an attack?','White needs open lines and a king in the middle. Castle first. A pawn given back is a fair price.'),
P('rnbqkb1r/ppp2ppp/5n2/8/2B5/2N2N2/PP3PPP/R1BQ1RK1 b kq','White is a pawn behind here. How many knights, bishops and castling moves is White ahead?',['One','Three','Five'],1,'White: two knights, a bishop and castling. Black: one knight.','Four good moves against one. That is a real lead, and White must use it soon.'),
M('r1b2rk1/pp3ppp/8/3q4/8/3B4/PP3PPP/R2QR1K1 w','Bxh7',W,'Gain time with a check.','The check costs Black the only move that could save the queen.',two),
]},
{id:'mate3',part:A,title:'Mate in three',about:'See the whole line',keys:['Look at all checks first, also the ones that seem crazy.','After each check ask: which answers does the other side have? Often there is just one.','See the final position in your head before you play the first move.'],items:[
M('6k1/5ppp/1n1p1q2/3B4/2P2r2/1Q2P3/1P4PP/R6K w','Ra8','Try first. '+M3,'Start on the back rank. What does the knight have to give up?','The knight is lured away from its place, and the queen comes in on b8.',{first:1,deep:3}),
T('Short lines, few answers','Three moves sounds like a lot. But when every move is a check, the other side often has only one answer. So you do not have a tree to work out, only one long branch.','6k1/5ppp/1n1p1q2/3B4/2P2r2/1Q2P3/1P4PP/R6K w',{arrows:['a1a8','b3b8']}),
M('4k3/2rpppp1/8/R2b4/2P3r1/8/R1B2PPP/7K w','Ra8',M3,'You have two rooks on one file.','The first rook pulls the bishop away, and the second rook comes with check again.',{deep:3}),
M('6k1/3q1p1p/p1pp1B2/3Q4/1nP1N1b1/8/P2P1PPP/6K1 w','Qg5',M3,'Your bishop already guards g7 and h8.','The bishop shuts the king in. The queen comes close with check and mates.',{deep:3}),
M('3q2k1/pQ3ppp/1p2p3/1r3R2/8/1PP3P1/5P1P/7K w','Qxf7',M3,'Queen and rook stand ready for the f-file.','The queen takes with check, the king has to go to the corner, and the back rank is weak.',{deep:3}),
M('6k1/6pp/4p3/pr1Q1r2/8/5RP1/1qP2P1P/4R1K1 w','Qxe6',M3,'Take with check. Which black pieces can help?','The queen takes with check, and the rooks finish the job.',{deep:3,black:1}),
]},
{id:'ranks',part:A,title:'Seventh and eighth rank',about:'Rooks deep inside',keys:['Two rooks on the seventh rank take everything that stands there.','If the king has no free square, look at the back rank first.','A trade that opens the back rank can be worth more than a piece.'],items:[
M('6k1/1R3ppp/8/8/2b5/8/1r3PPP/3R2K1 w',{mate:1},'Try first. You can win a rook. Is there something better?','Look at the back rank.','Always look for mate before you take something.',{first:1}),
T('Which rank?','On the seventh rank a rook eats pawns. On the eighth rank it gives mate if the king has no way out. A strong rook move often threatens both.','6k1/1R3ppp/8/8/2b5/8/1r3PPP/3R2K1 w',{arrows:['d1d8'],arrows2:['b7b2']}),
M('r5k1/1R1R1p1p/6p1/8/8/7P/5PP1/6K1 w','Rxf7','Your rooks are doubled on the seventh rank. Start eating.','Which pawn protects the king best?','The rook cannot be taken, because the other one protects it. More pawns will fall.'),
M('6k1/5ppp/8/8/8/8/2r2PPP/1R1R2K1 w',{mate:1},'Mate in one. Only one of the two rooks can do it.','After each check, look whether the black rook can step in between.','From d8 the check is too close: the black rook cannot reach a square in between. After a check on b8 it could block on c8.'),
M('2r3k1/pp3ppp/4p3/3p4/3P4/8/PP3PPP/2R2RK1 w',{mate:1},'Black forgot something. Mate in one.','Only one black piece guards the back rank.','The rook takes and it is mate. A small hole for the king would have helped.'),
M('5rk1/pp3ppp/8/8/8/8/PP3PPP/2R2RK1 w',{uci:['c1c7']},'Bring a rook to the seventh rank.','Which file is open?','The rook attacks b7, and the other rook can follow.'),
]},
{id:'discover5',part:A,title:'Discovered attack',about:'Two threats with one move',keys:['When the front piece moves, the piece behind it attacks. The front piece can do whatever it likes.','The best front move is a check, a capture or a second threat.','In your own position: do not leave your queen facing a rook or a bishop, even with something in between.'],items:[
M('6k1/pp3ppp/8/3q4/8/3B4/PP3PPP/3Q2K1 w','Bxh7','Try first. Both queens look at each other, with your bishop in between. '+W,'Move the bishop away with check.','The king has to react to the check, and your queen takes the queen.',{first:1,...two}),
T('The empty threat','A piece that stands in front of a queen or a rook is loaded like a spring. Black should have moved the queen away one move earlier.','6k1/pp3ppp/8/3q4/8/3B4/PP3PPP/3Q2K1 w',{arrows:['d3h7','d1d5']}),
M('2k5/1ppN2p1/p6n/3R1B1p/rbP5/1P6/6PP/6K1 w','Nb6','Win a rook.','The bishop looks at the king behind your knight. Where can the knight do the most damage?','It is a double check, and the knight attacks the rook on a4 as well.'),
M('6k1/q2b1p1p/p7/5n2/6P1/P2N2Q1/B1P5/2K5 w','gxf5','Win a piece.','The front piece can also be a pawn.','The pawn takes with a discovered check from the queen.'),
M('2k5/pp1pn3/4q2b/2B4p/8/7N/P4PPP/2Q3K1 w','Be3','Win a piece.','Your queen stands behind the bishop on the c-file. Look for a second target.','The queen gives check, and the bishop attacks the bishop on h6.'),
M('2kr4/ppp5/4N3/8/2n5/2b4B/3P2PP/6KR w','Nxd8','The knight can move with a discovered check. Take the best thing.','The bishop on h3 gives check when the knight leaves.','The rook falls, and Black still has to answer the check.',{black:1}),
]},
{id:'pin5',part:A,title:'Use the pin',about:'Attack, take, and look again',keys:['A pinned piece protects nothing. Take what it seems to protect.','Attack the pinned piece again, best of all with a pawn.','Check first whether the pin is real: can the piece move away with check?'],items:[
M('6k1/1r1ppppp/8/p4R1B/P3P3/1n6/1P3P1P/6K1 w','Bxf7','Try first. Win material.','Look at the diagonal towards the king, and at the knight.','The bishop takes with check, and after that the knight on b3 hangs as well.',{first:1}),
T('What does it still protect?','The knight on d7 is pinned to the king. It looks as if it protects the bishop on f6 and the pawn on e5. It protects neither.','4k3/3n1ppp/5b2/1B2p3/8/5N2/5PPP/4R1K1 w',{arrows:['b5e8'],marks:['f6','e5']}),
M('4k3/3n1ppp/5b2/1B2p3/8/5N2/5PPP/4R1K1 w',{uci:['f3e5']},'The knight on d7 is pinned. Win a pawn and keep the pressure.','Which pawn does the knight only seem to protect?','The knight may not take back. If the bishop takes, you trade on d7, and then your rook takes on e5.'),
M('6k1/p1qr1pp1/7p/Qn1p2RN/8/7P/PPP3P1/2K5 w','Rxg7','Win material.','Is the pawn on g7 really protected? Look at the knight on h5 too.','The rook takes with check and is protected by the knight. After that the knight on b5 is lost.'),
S('4k3/3nbppp/5n2/1B4B1/8/8/5PPP/4R1K1 w',{pinned:'b'},'Which black pieces are pinned to the king? Tap them.','Look at the open lines towards e8.','The knight on d7 is pinned by the bishop, and the bishop on e7 by the rook.'),
M('4kr1n/4p3/2p3p1/pN1R3B/4b3/3P4/5PPP/6K1 w','Nc7','Many pieces are hanging. Find the best move.','Give check first.','The knight saves itself with check. Then the rook has time as well.'),
]},
{id:'defend5',part:A,title:'Defend well',about:'Stay calm and find the best move',keys:['First ask: what is the threat? Then look for all the ways to stop it.','A check in between can save a piece.','The best defence often does something else as well.'],items:[
M('4k2r/1p2pppp/3B4/1n6/1P1P4/b1R2PP1/1N5P/6K1 w','Rc8','Try first. Many of your pieces are attacked. Find the way out.','A check comes first.','The rook leaves with check and wins the rook in the corner.',{first:1}),
T('In-between moves','You do not always have to react at once. If you have a check or a bigger threat, play it first. The other side must answer, and then you save your piece.','4k2r/1p2pppp/3B4/1n6/1P1P4/b1R2PP1/1N5P/6K1 w',{arrows:['c3c8','c8h8']}),
M('2k5/p4q2/2p5/1Q5p/3n4/8/2N2PPP/6K1 w','Qa6','Your queen and your knight are attacked. Solve both.','Give check, and see what is still attacked afterwards.','Black has to answer the check. Then your knight can take on d4.'),
M('1nk5/ppp5/2r5/6pR/4P2b/8/PPNB4/2K5 w','Rh8','Your knight is pinned by the rook on c6. Find something better than protecting it.','Your rook can give check.','The check wins the knight on b8, and the pin does not matter any more.'),
M('2k5/pppr4/4R3/4Bp2/2b5/5PP1/4N2P/5nK1 w','Re8','Two white pieces are attacked. Save the situation.','Which check forces a trade?','After the trade you have time to take the knight on f1.'),
M('6k1/3ppp1p/R1r3p1/8/2NP4/2b3P1/3nPP1P/B6K w','Ra8','Three pieces hang on both sides. What comes first?','The rook on a6 is attacked. Can it leave with check?','The rook saves itself with check, and then the knight takes on d2.',{black:1}),
]},
{id:'attack5',part:A,title:'Attack on the king',about:'Combine what you know',keys:['Bring one more attacker than there are defenders.','Look at dark and light squares: where a pawn has moved, there are holes.','If the queen and one helper reach the king, it is often over.'],items:[
M('r1b2rk1/ppqn1p1p/2p3p1/8/8/3B3Q/PP3PPP/R1B1R1K1 w',{uci:['c1h6']},'Try first. The pawn on g6 has left holes behind. Use them with a gain of time.','Which dark squares near the king are weak?','The bishop comes to h6 and attacks the rook. No black piece guards the dark squares.',{first:1}),
T('Holes around the king','When the g-pawn goes to g6, the squares f6 and h6 lose their guard. A bishop on the dark squares would protect them. Here Black’s bishop stands on c8, on the wrong colour.','r1b2rk1/ppqn1p1p/2p3p1/8/8/3B3Q/PP3PPP/R1B1R1K1 w',{marks:['f6','h6']}),
M('r4rk1/ppq2pbp/2p3p1/8/4N3/1P5Q/PB3PPP/3R2K1 w',{uci:['b2g7']},'Which trade helps your attack most?','Who guards the dark squares around the black king?','Without the bishop on g7 the king has no one left for the dark squares. Your knight and your queen can come closer.'),
M('r1bq1rk1/ppp2ppp/2n2n2/6N1/8/2NB4/PPPQ1PPP/R3R1K1 w',{uci:['d2f4','d2e3']},'Bring your queen towards the king.','The f-file and the h-file are close to the king.','The queen gets closer, and Black has to think about h7 all the time.'),
M('1k6/ppp4p/8/1r4p1/8/2Q1P2P/q4PP1/R5K1 w','Qh8',M2,'The black queen is attacked, but look at the back rank first.','The queen gives check from far away, and the only piece that can block it is lost.',two),
M('5k2/3pppp1/1r4R1/2q5/P7/6P1/1Q1P1P1P/6K1 w','Qxg7',M2,'Queen and rook work together on the g-file.','The queen takes with check, the king runs, and the queen follows.',black),
]},
{id:'opening5',part:B,title:'The opening: think along',about:'Ideas instead of memory',keys:['Do not learn moves by heart. Ask what each move does.','Before you copy the other side’s move, check whether it still works.','Fight for the centre with pawns, and give check only if it helps you.'],items:[
M('rnbqkb1r/pppp1ppp/8/4N3/4n3/8/PPPP1PPP/RNBQKB1R w KQkq',{uci:['d1e2']},'Try first. Black copied your moves and took your pawn. Use the open file.','Attack the knight, and look at what stands behind it.','If the knight runs away, the white knight moves with a discovered check and wins a lot. Copying is dangerous.',{first:1}),
T('Copy or think?','White took on e5, and Black took on e4. It looks equal, but White is to move. On an open e-file that one move matters.','rnbqkb1r/pppp1ppp/8/4N3/4n3/8/PPPP1PPP/RNBQKB1R w KQkq',{arrows:['d1e2'],arrows2:['e2e8']}),
M('rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq','Nxe5','Your knight seems to be pinned to the queen. Look closer.','What happens after the bishop takes your queen?','If Black takes the queen, two small pieces give mate. If Black takes the knight, your queen takes the bishop on g4.'),
M('r1bqk1nr/pppp1ppp/8/2b1n3/2BPP3/8/PPP2PPP/RNBQK2R b KQkq',{uci:['e5c4','c5b4']},'You are Black. A white pawn attacks two of your pieces. Do not lose one.','Take something, or give a check first.','The knight takes a bishop, or the bishop leaves with check. Either way you do not lose a piece.'),
M('r1bqkbnr/pppp1ppp/2n5/8/2BpP3/5N2/PPP2PPP/RNBQK2R b KQkq',{uci:['g8f6','f8e7','f8c5']},'You are Black and a pawn ahead. Which move helps your development most?','Bring a piece out and attack something.','The knight on f6, for example, comes out and attacks e4. Development is better than holding on to the extra pawn at any price.'),
]},
{id:'outpost',part:B,title:'Strong squares',about:'A home for your knight',keys:['A strong square is one that no enemy pawn can attack any more.','A knight on a strong square in the middle is often as good as a rook.','Protect the piece there with a pawn, and trade the enemy pieces that could take it.'],items:[
S('6k1/pp3ppp/3p4/4p3/4P3/2N5/PP3PPP/6K1 w',{at:['d5']},'Try first. Which square in Black’s half is perfect for the white knight? Tap it.','Which square can no black pawn attack?','The black c-pawn and e-pawn can no longer guard d5. The pawn on e4 protects your knight there.',{first:1}),
T('No pawn can chase it','Black has no c-pawn, and the e-pawn has already passed e6. So no pawn will ever attack d5. A knight there stays for the whole game.','6k1/pp3ppp/3p4/3Np3/4P3/8/PP3PPP/6K1 w',{marks:['d5'],arrows2:['e4d5']}),
M('r4rk1/pp3ppp/3p4/4p3/4P3/2N5/PP3PPP/R4RK1 w',{uci:['c3d5']},'Put the knight on its best square.','The strong square is in the middle.','The knight looks at c7, e7, f6 and b6 and cannot be chased away.'),
M('r4rk1/pp1b1ppp/3p1n2/4p1B1/4P3/2N5/PP3PPP/R4RK1 w',{uci:['g5f6']},'You want the knight to stay on d5 for ever. Which black piece could take it? Trade that piece.','The knight on f6 guards d5.','After the trade only the bishop on light squares is left to fight for d5, and the black pawns are broken too.'),
P('6k1/pp3ppp/8/3p4/3P4/5N2/PP3PPP/6K1 w','Where would the white knight be strongest?',['On e5','On h4','On g5'],0,'Which of these squares is protected by a pawn?','The pawn on d4 protects e5. Black can chase it only with the f-pawn, and that weakens the king.'),
]},
{id:'openfile',part:B,title:'The open file',about:'Rooks need roads',keys:['Put a rook on an open file before the other side does.','Double your rooks, and then enter on the seventh rank.','A file is only worth something if you can get in somewhere.'],items:[
M('r4rk1/pp3ppp/2n5/8/8/2N5/PP3PPP/R4RK1 w',{uci:['a1d1','f1d1','f1e1','a1e1']},'Try first. Give one of your rooks a job.','Which files have no pawns at all?','The rook now rules an open file, and Black must react.',{first:1}),
T('Open and half-open','A file without pawns is open. A file with only an enemy pawn is half-open: there your rook has a target. Here the d-file is open, and the c-file is half-open for White.','6k1/ppp2ppp/8/8/8/8/PP3PPP/2RR2K1 w',{arrows:['d1d8'],arrows2:['c1c7']}),
M('r2r2k1/pp3pp1/2p4p/8/8/2P2N2/PP2RPPP/3R2K1 w',{uci:['e2d2']},'Fight for the d-file. How do you get more force on it?','Double your rooks.','Two rooks on one file support each other. If Black trades, your other rook takes back and the file is yours.'),
M('5rk1/pp3ppp/8/8/8/8/PP1R1PPP/3R2K1 w',{uci:['d2d7']},'The file is yours. Now enter.','Where do rooks like to be?','The rook reaches the seventh rank and attacks b7. The other rook protects it.'),
P('3r2k1/p1p2ppp/1p6/8/8/8/PPP2PPP/3R2K1 w','Both sides have one rook on the open d-file, and White is to move. What does White keep in mind?',['Not leaving the file to Black without a reason','Moving the rook to a1','Pushing the h-pawn'],0,'Who gets the file if your rook goes away?','If you leave, Black’s rook comes in. If you trade, ask first whether the pawn ending is good for you.'),
]},
{id:'race',part:B,title:'The pawn race',about:'Count before you run',keys:['Count the moves for both sides. Who promotes first, and with check?','After promotion look again: who gives the first check, and can one queen take the other?','Sometimes one king move helps your pawn and slows theirs at the same time.'],items:[
M('3k1K2/8/8/7P/p7/8/8/8 w',E,'Try first. '+ONE,'Count your steps and Black’s steps.','You promote first, and your new queen controls the corner a1. King moves waste time.',{first:1}),
T('How to count','Both pawns need three moves, but White starts. And look at the long diagonal: a queen on h8 controls a1, so the black pawn is lost as soon as it promotes. Always count, and then look at the board after the last move.','3k1K2/8/8/7P/p7/8/8/8 w',{arrows:['h5h8'],arrows2:['h8a1']}),
M('8/5k1p/8/1P1p4/3P4/6K1/8/8 w',E,ONE,'The black king stands near your pawn. Is it inside the square?','The pawn starts at once and the king is one step late.'),
M('8/8/2K2p2/P7/3p2p1/8/1P3P2/k7 w',E,ONE,'Which pawn is fastest?','The a-pawn needs only three moves. You do not have time to save the pawn on b2.'),
M('8/8/1p6/8/P7/5K2/8/3k4 w',E,HOLD,'Your king has two jobs. Walk towards both.','The king comes back to the pawns just in time. Moving the pawn loses it.'),
M('8/1K5k/6pp/p7/7P/3P2P1/8/8 w',E,HOLD,'Black has a pawn that runs. What can you do in the same number of moves?','Your own pawn runs as well, and both sides get a queen.'),
]},
{id:'breakthru',part:B,title:'The breakthrough',about:'Give two, promote one',keys:['Pawns that face each other can break through if they are far enough forward.','Give up one pawn, then another, so that the third one gets through.','Check where the kings are. If the black king is close enough, do not try it.'],items:[
M('8/5ppp/8/5PPP/8/1k6/8/1K6 w',E,'Try first. Three pawns against three. '+ONE,'Start with the pawn in the middle.','Whichever pawn takes, you push on the other side, and one pawn gets through.',{first:1}),
T('The trick','The pawn in the middle steps forward. If Black takes with the f-pawn, the h-pawn goes on. If Black takes with the h-pawn, the f-pawn goes on. One of your pawns always finds a free road.','8/5ppp/6P1/5P1P/8/1k6/8/1K6 b',{arrows:['f7g6','h5h6'],arrows2:['h7g6','f5f6']}),
M('8/5pp1/6p1/5P1P/8/1k6/8/1K6 w',E,'Black took with the h-pawn. '+ONE,'Which pawn is now blocked by nobody, if you open the road?','The f-pawn goes forward. Now the h-pawn gets through.'),
M('8/6pp/6p1/5P1P/8/1k6/8/1K6 w',E,'Black took with the f-pawn. '+ONE,'Do the same on the other side.','The h-pawn goes forward, and the f-pawn gets a free road.'),
M('8/ppp5/8/PPP5/8/7k/8/7K w',E,'The other side of the board. '+ONE,'The same idea.','The middle pawn first. The rest is the same.',{black:1}),
P('8/5ppp/4k3/5PPP/8/8/8/1K6 w','Now the black king stands on e6. Would the breakthrough still be safe?',['Yes, always','No, the king can catch the pawn'],1,'How far is it from e6 to the last rank?','The black king is inside the square of the pawn. Look at the kings before you give anything up.'),
]},
{id:'rookpawn',part:B,title:'Rook against pawn',about:'Cut off, attack, or give the rook',keys:['The rook wins if its king is close, or if the enemy king can be cut off.','Attack the pawn from behind or from the side, and bring your king.','With the pawn: bring your king forward together with the pawn, and keep the enemy king away.'],items:[
M('3K4/8/7k/8/6p1/1R6/8/8 w',E,'Try first. '+ONE,'Do not let the black king pass.','The rook cuts the king off on the fifth rank. Without its king the pawn is lost.',{first:1}),
T('Cut off the king','The rook stands on the fifth rank like a wall. The black king cannot cross it. If the pawn walks on alone, the rook takes it in the end.','3K4/8/7k/1R6/6p1/8/8/8 b',{arrows:['b5h5']}),
M('8/8/8/8/1K6/2p5/3k4/1R6 w',E,ONE,'King and rook against pawn and king. Which white piece should move?','The king attacks the pawn, and the black king cannot protect it for long.'),
M('8/8/8/6K1/8/2p5/3R4/4k3 w',E,ONE,'Your rook is attacked. Where does it stop the pawn best?','In front of the pawn the rook is safe, and the pawn will be lost.'),
M('6k1/8/1P3r2/3K4/8/8/8/8 w',E,HOLD,'You have the pawn this time. Which piece leads the way?','The king protects the pawn and walks along with it. Black has to give the rook for it.'),
M('8/4r3/4P3/8/6K1/8/k7/8 w',E,HOLD,'Get your king next to the pawn at once.','The king comes closer, and the black king is far away. Black cannot win.'),
]},
{id:'rookend',part:B,title:'Rook endings',about:'The two positions to know',keys:['Rooks belong behind passed pawns, yours and theirs.','With a pawn on the seventh rank and the king in front of it: build a bridge with the rook on the fourth rank.','Defending: keep your rook on the sixth rank until the pawn moves, then check from behind.'],items:[
M('1K1k4/1P6/8/8/8/8/r7/2R5 w',{uci:['c1d1']},'Try first. Your king stands in front of its pawn. How do you get it out?','First drive the black king one file further away.','The black king has to leave. Then the rook goes to the fourth rank and later shields your king from checks.',{first:1}),
T('Build a bridge','The rook waits on the fourth rank. The king steps out, Black gives checks from behind, and at the right moment the rook steps in between. This position has helped to win games for hundreds of years.','8/1P1K1k2/8/8/3R4/8/8/2r5 b',{marks:['d4'],arrows:['d7c7']}),
M('4k3/7R/8/3KP3/8/8/8/1r6 b',{uci:['b1b6']},'You are Black and a pawn behind. Where does your rook hold the draw most easily?','Do not let the white king step onto the sixth rank.','The rook on the sixth rank keeps the king out. When the pawn goes to e6, the rook runs down and gives checks from behind.'),
M('4k3/7R/4P3/3K4/8/1r6/8/8 b',{uci:['b3b1','b3d3']},'You are Black. The pawn has just moved to e6. What now?','The white king has lost its shelter.','Now the checks from behind start. The white king has nowhere to hide.'),
M('8/1R6/4P3/8/5r2/5k1K/8/8 w',E,ONE,'You may offer your rook.','The rook clears the way for the pawn with a threat. Black cannot stop the pawn any more.'),
M('4r3/2p5/8/8/4kP1P/8/8/1R4K1 w',E,ONE,'King and rook of Black stand on one line.','The check from e1 goes through the king to the rook behind it.',{black:1}),
]},
{id:'holddraw',part:B,title:'Hold the draw',about:'Save half a point',keys:['Look for a stalemate, endless checks, or a trade into an ending that cannot be won.','A rook’s pawn and a bishop of the wrong colour do not win.','Do not give up. Ask what the other side still has to prove.'],items:[
M('7k/8/8/6QK/8/8/6q1/8 b',{uci:['g2g5']},'Try first. You are Black. Are you worse here? Find the simplest draw.','Take, and look at what is left.','After the trade only two kings are left.',{first:1}),
T('Three ways to save a game','Endless checks, stalemate, and too little material. In a bad position ask for each of them: could I reach that?','8/8/8/8/3k4/R7/3p4/K7 w',{arrows:['a3a4']}),
M('8/8/8/8/3k4/R7/3p4/K7 w',E,HOLD,'Your rook has to give checks, but from where?','The rook gives checks from the side. If the king comes too close to the rook, it can stop the pawn from behind.'),
M('8/5RK1/8/8/8/4k3/6p1/8 w',E,HOLD,'The pawn is about to promote. Which checks do you have?','The checks from the seventh rank go on and on, and the king never gets rid of them without losing the pawn.'),
M('8/7p/1p6/8/1K1p4/1P1P4/2k4P/8 w',E,HOLD,'Keep your king active.','The king protects and attacks at the same time.'),
M('8/p7/8/8/K1p5/2P5/P1k5/8 w',E,HOLD,'Do not defend. Counterattack.','The king goes for the pawn on c4. In the end the pawns disappear.'),
]},
{id:'wrongbishop',part:B,title:'The wrong bishop',about:'One corner decides',keys:['With a rook’s pawn you need a bishop that controls the corner where the pawn promotes.','If it does not, the king in the corner cannot be driven out.','Know this before you trade. It wins and saves many games.'],items:[
P('7k/8/6K1/7P/8/3B4/8/8 w','Try first. White has an extra bishop and a pawn. Can White win?',['Yes','No'],1,'Which colour is the square h8?','The bishop moves on light squares, and h8 is dark. The black king stays in the corner, or it is stalemate.',{first:1}),
T('Right or wrong?','The square h8 is dark. A bishop on dark squares can drive the king out of it, and then the pawn promotes. A bishop on light squares cannot. That is why it is called the wrong bishop.','7k/8/6K1/7P/8/3B4/8/8 w',{marks:['h8']}),
S('8/8/8/8/P7/8/8/2B3K1 w',{at:['a8']},'White wants to promote the a-pawn. Which corner must the bishop control? Tap it.','Where does the pawn become a queen?','The corner a8 is a light square. This bishop moves on dark squares, so it is the wrong one.'),
M('8/8/4k3/6K1/7P/3B4/8/8 b',E,'You are Black. '+HOLD,'Which corner do you want to reach?','The king reaches the corner in time.'),
M('6k1/5n2/8/5KPP/8/3B4/8/8 b',E,'You are Black. '+HOLD,'Which white pawn must disappear, so that only the h-pawn is left?','You give the knight for the g-pawn. White is left with a rook’s pawn and the wrong bishop.'),
P('6k1/8/8/8/7P/8/8/2B3K1 w','White has this bishop and this pawn. Is it the right bishop?',['Yes','No'],0,'What colour is c1? And h8?','Both squares are dark. This bishop can chase the king out of the corner, so White wins.'),
]},
];
