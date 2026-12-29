"""遊戲配樂的曲譜（機甲戰、步行關、標題）。旋律用音級寫：1＝主音、8＝高八度，# b 升降；時值 s¼ e½ d¾ q1 t1½ h2 p3 w4 拍，| 是小節線。
主題分配：蒼焰（C）、黑犬（K）、巨物（G）、疾走（S）、同伴（T）、誓言（O）、夜空（N）、進擊（M）、深海（W）。"""
TUNES = {
 'C': ('Dm Bb F C Dm Bb Gm A', '5e 8q 9e 10t 9e | 8t 7e 8q 6q | 5e 7q 10e 11t 10e | 9t 10e 11q 9q | 5e 8q 9e 10t 11e | 12t 11e 10q 8q | 11t 10e 11e 12e 13q | 12p 7#q'),
 'K': ('Dm Dm Eb Dm Bb Gm Eb A', '8t 7e 8q 10q | 9t 8e 5h | 9bt 8e 6q 9bq | 8p 5q | 10t 8e 6q 10q | 11t 10e 8h | 11q 9bq 11q 13q | 12h 9q 7#q'),
 'G': ('Dm Dm Bb Bb Gm Gm Eb A', '8p 9e 10e | 12p 11e 10e | 10p 9e 8e | 6p 8q | 11p 12e 13e | 13p 12e 11e | 11h 9bh | 12p 7#q'),
 'S': ('Dm C Bb C Dm F Gm A', '5e 8e 8e 9e 10q 8q | 9e 11e 11e 10e 9h | 10e 10e 9e 8e 6q 10q | 9t 7e 9h | 8e 10e 10e 11e 12q 10q | 12e 14e 14e 12e 14h | 13q 11e 12e 13q 11q | 12p 9q'),
 'T': ('Bb F Gm Dm Bb F C C', '10q 12t 13e 12q | 12t 10e 7h | 8e 8e 11t 10e 11q | 10t 9e 8h | 10q 12t 13e 12q | 14t 12e 10h | 11q 9q 11q 12q | 11p 9q'),
 'O': ('Bb C Dm Dm Bb C F A', '8q 10t 8e 10q | 11t 10e 9h | 12t 11e 10q 8q | 10q 9q 8h | 13t 12e 10q 8q | 11q 9q 14t 13e | 12p 10q | 11q 9q 7#h'),
 'N': ('Dm Bb C Am Dm Bb C A', '8d 10d 12e 12h | 13d 12d 10e 10h | 11d 9d 7e 9h | 9d 7d 5e 7h | 8d 10d 12e 15h | 13d 12d 10e 13h | 14d 11d 9e 11h | 12p 9q'),
 'M': ('Dm F C Gm Bb F A A', '8q 8e 9e 10h | 12q 12e 13e 12h | 11q 9e 11e 14q 11q | 11t 10e 8h | 10q 10e 12e 13h | 12q 10e 12e 14h | 12t 11e 9q 7#q | 12p 5q'),
 'W': ('Dm Eb Dm Eb Gm Eb Bb A', '8h 5h | 6h 9bh | 8h 12h | 11h 9bh | 11h 13h | 13q 11q 9bh | 10h 13h | 12p 7#q'),
 'v1': ('Dm Dm Bb C Dm Dm Gm A', '1q 3e 5t 4q | 3t 2e 1h | 3q 4e 6t 5q | 4t 2e 4h | 5q 8e 7t 5q | 3t 4e 5h | 6t 5e 4q 8q | 7#h 9q 5q'),
 'v2': ('Dm Dm Dm Dm Bb Bb Gm A', '1e 1e 3q 2q 1q | 5t 4e 3h | 1e 1e 3q 5q 4q | 3t 2e 1h | 3e 3e 6q 5q 3q | 8t 6e 3h | 4e 4e 6q 8q 6q | 5p 7#q'),
 'v3': ('Bb C Dm F Gm Bb C A', '3h 6q 8q | 7h 4h | 8h 5h | 7t 5e 3h | 4q 6q 8h | 10h 8h | 9t 7e 4h | 5p 7#q'),
 'v4': ('Dm C Bb F Gm Dm A A', '1t 5e 5h | 4t 2e 4h | 3t 6e 6h | 5t 3e 5h | 4t 6e 8h | 5t 3e 1h | 2t 5e 5h | 7#p 5q'),
 'e1': ('Bb Bb C C D D D D', '10h 12h | 13p 12q | 11h 12h | 14p 13q | 12h 10#h | 12h 15h | 15w | 15w'), 'e2': ('Bb Bb F F C C Dm Dm', '10h 13h | 12p 10q | 14h 12h | 10w | 11h 14h | 13h 11h | 12w | 12p 11q'), 'e3': ('Dm Dm Bb Bb Gm Gm Dm Dm', '12p 10q | 8w | 13h 10h | 8w | 11h 10h | 8h 6h | 5w | 1w'),
 'r1': ('Dm Dm Dm Dm Dm Dm Bb C', ''), 'r2': ('Dm Dm Eb Dm Dm Dm Eb C', ''), 'r3': ('Dm Dm F F Bb Bb Gm A', ''), 'r4': ('Dm C Bb Bb Dm C Eb A', ''),
}
# 曲名: (拍速, 移調, 低音型, 琶音型, 段落…)；段落＝鼓:吉他:曲調（~ 只用和聲）:編制[:這一段升幾個半音]
SONGS = {
 # 本篇
 'battle1': (140, 0, 'oct', 0, 'pulse:-:v1:bpkar', 'fourB:-:~v1:bpasc', 'half:stab:~r1:gbphwyr', 'four:push:C:gbpcvhlwsa', 'four:push:C:gbpcvhlwsa:2'),
 'encircled': (136, 2, 'saw', 1, 'fourB:-:~r3:bpas', 'pulse:-:v3:bpkar', 'war:stab:~r1:gbphyr', 'four:push:T:gbpcvhlwa', 'drive:push:T:gbpcvhlws'),
 'ridgeline': (118, -2, 'oct', 2, 'pulse:-:v3:bpkav', 'half:-:v4:bpashr', 'half:long:T:gbpcvhla', 'war:stab:~r3:gbpswyr', 'half:long:T:gbpcvhlwsa:2'),
 'ravine': (104, 0, 'saw', 3, 'war:-:~r1:bpay', 'pulse:-:v4:bpkhr', 'half:stab:G:gbpcvhws', 'war:stab:~r4:gbpasyr', 'half:long:G:gbpcvhlws'),
 'siege': (112, 0, 'saw', 1, 'war:stab:~r1:gbpsyh', 'half:-:v2:bpahkr', 'half:long:G:gbpcvhlw', 'warK:iron:~r2:gbpsyhr', 'half:push:G:gbpcvhlwsa:2'),
 'blackDog': (126, -3, 'reese', 2, 'pulse:-:v2:bpka', 'fourB:-:~r2:bpasr', 'half:stab:K:gbpcvhw', 'break:stab:~r2:gbpaswyr', 'four:push:K:gbpcvhlwsa'),
 'blade': (148, -3, 'oct', 0, 'fourB:stab:~r2:gbpasy', 'four:iron:v2:gbpvhr', 'four:push:K:gbpcvhlwa', 'half:stab:~r4:gbpcswyr', 'drive:push:K:gbpcvhlwsa:3'),
 'supply': (142, 3, 'oct', 3, 'fourB:-:~r3:bpask', 'pulse:-:v3:bpkar', 'four:stab:~r1:gbpaswy', 'half:stab:M:gbpcvhwr', 'four:push:M:gbpcvhlwsa'),
 'blaze': (160, 3, 'oct', 0, 'fourB:gallop:~r3:gbpasyr', 'four:push:S:gbpcvhlwa', 'half:stab:~r4:gbpchwyr', 'four:push:S:gbpcvhlwsa', 'drive:push:S:gbpcvhlwsa:2'),
 'airfield': (150, 5, 'oct', 1, 'fourB:-:~r3:bpasw', 'pulse:-:v3:bpkavr', 'four:push:N:gbpcvhlwa', 'half:stab:~r4:gbpaswyr', 'four:push:N:gbpcvhlwsa'),
 'intercept': (154, 2, 'reese', 0, 'break:stab:~r1:gbpasw', 'fourB:-:v2:bpkar', 'four:push:S:gbpcvhlw', 'break2:iron:~r2:gbpasyr', 'four:push:S:gbpcvhlwsa'),
 'nightHeron': (156, 0, 'reese', 2, 'fourB:-:v2:bpkas', 'break:stab:~r2:gbpawyr', 'four:push:N:gbpcvhlwa', 'half:stab:~r4:gbpchswr', 'four:push:N:gbpcvhlwsa:2'),
 'stronghold': (116, -3, 'saw', 3, 'war:-:~r2:bpasy', 'half:-:v4:bpkhar', 'half:stab:G:gbpcvhwa', 'warK:iron:~r2:gbpsyr', 'half:long:G:gbpcvhlws:3'),
 'oath': (134, 0, 'oct', 0, 'pulse:-:O:bpkav', 'fourB:stab:~v3:gbpasr', 'four:push:O:gbpcvhlwa', 'half:stab:~r4:gbpcswyr', 'four:push:O:gbpcvhlwsa:2'),
 'final': (152, -2, 'oct', 1, 'fourB:gallop:~r1:gbpasy', 'half:stab:v4:gbpvhcr', 'four:push:C:gbpcvhlwa', 'warK:iron:~r4:gbpswyr', 'drive:push:C:gbpcvhlwsa:4'),
 'tide': (122, 0, 'saw', 2, 'war:-:~r3:bpasy', 'pulse:-:v4:bpkhar', 'half:long:M:gbpcvhlw', 'half:stab:~r1:gbpaswyr', 'four:push:M:gbpcvhlwsa:2'),
 # 前傳第六章
 'zSortie': (138, 0, 'oct', 3, 'pulse:-:C:bpka', 'fourB:-:~v1:bpasr', 'four:push:C:gbpcvhlwa', 'half:stab:~r1:gbpchswyr', 'four:push:C:gbpcvhlwsa:3'),
 'zHound': (124, -3, 'reese', 1, 'war:-:~r2:bpay', 'half:stab:v2:gbpvhr', 'half:stab:K:gbpcvhwa', 'break:stab:~r2:gbpaswr', 'half:push:K:gbpcvhlws'),
 'zDuel': (146, -3, 'oct', 0, 'fourB:iron:~r2:gbpasy', 'half:stab:~r4:gbpchwr', 'four:push:K:gbpcvhlwa', 'fourB:stab:O:gbpkcvsr', 'drive:push:K:gbpcvhlwsa:2'),
 # 失落防線
 'lConvoy': (130, 2, 'oct', 2, 'pulse:-:v1:bpka', 'fourB:-:~r3:bpasr', 'four:push:T:gbpcvhlwa', 'half:stab:~r3:gbpsyhwr', 'four:push:T:gbpcvhlwsa'),
 'lBreak': (142, 0, 'saw', 1, 'war:stab:~r1:gbpasy', 'fourB:-:v2:bpkahr', 'four:push:M:gbpcvhlwa', 'warK:iron:~r2:gbpswyr', 'four:push:M:gbpcvhlwsa:2'),
 'lRush': (158, 2, 'oct', 3, 'fourB:gallop:~r3:gbpasy', 'four:push:S:gbpcvhlwa', 'break:stab:~r4:gbpaswr', 'half:stab:~r1:gbpchyr', 'four:push:S:gbpcvhlwsa:3'),
 'lWhale': (120, 0, 'reese', 2, 'war:-:W:bpav', 'half:stab:~r2:gbpasyr', 'half:long:W:gbpcvhlw', 'warK:iron:~r2:gbpswyr', 'half:push:W:gbpcvhlwsa'),
 'lBarrage': (148, -2, 'oct', 1, 'warK:stab:~r1:gbpasy', 'four:iron:v4:gbpvhr', 'four:push:M:gbpcvhlwa', 'half:stab:~r4:gbpcswyr', 'drive:push:M:gbpcvhlwsa:2'),
 'lCaptain': (150, -3, 'oct', 3, 'fourB:gallop:~r2:gbpasy', 'pulse:-:K:bpkavr', 'four:push:K:gbpcvhlwa', 'half:stab:~r4:gbpcswyr', 'four:push:O:gbpcvhlwsa:3'),
 'lLeap': (160, 5, 'oct', 0, 'fourB:-:~r3:bpaswr', 'four:push:N:gbpcvhlwa', 'half:stab:~r4:gbpchwyr', 'four:gallop:S:gbpcvhwas', 'four:push:N:gbpcvhlwsa'),
 'lBeast': (128, 0, 'saw', 1, 'warK:stab:~r2:gbpasyh', 'half:-:v2:bpkahr', 'half:long:G:gbpcvhlwy', 'warK:iron:~r2:gbpcswyr', 'four:push:C:gbpcvhlwsa'),
}
# 步行關：潛伏時只有秒針、脈衝與琶音，開打才上鼓、吉他與合唱
SONGS |= {
 'zFall': (112, 0, 'reese', 2, 'tick:-:v2:bpka', 'tick:-:~r2:bpar', 'half:stab:v2:gbpvsh', 'break2:stab:~r2:gbpaswyr', 'half:push:C:gbpcvhsa'),
 'zCord': (128, -2, 'oct', 1, 'tick:-:~r1:bpa', 'tick:-:v1:bpkar', 'fourB:stab:~r1:gbpasy', 'four:-:v4:bpvhasr', 'four:push:C:gbpcvhsw'),
 'zNorth': (92, 0, 'saw', 3, 'tick:-:v3:bpka', 'tick:-:~r3:bpar', 'half:-:v3:bpvash', 'war:stab:~r4:gbpsyr', 'half:long:T:gbpcvhs'),
 'zRoad': (136, 3, 'reese', 0, 'tick:-:~r1:bpar', 'break2:-:~r3:bpas', 'break:stab:v4:gbpvhr', 'fourB:stab:~r4:gbpaswy', 'four:push:S:gbpcvhwsa'),
 'zIgnite': (144, 0, 'oct', 0, 'fourB:-:v1:bpkasr', 'war:stab:~r1:gbpsyhr', 'four:push:C:gbpcvhlwa', 'four:push:C:gbpcvhlwsa:2', 'drive:push:C:gbpcvhlwsa:4'),
 'lNight': (100, -3, 'reese', 3, 'tick:-:~r2:bpa', 'tick:-:v2:bpkar', 'half:-:K:bpvas', 'war:stab:~r2:gbpsyr', 'half:stab:K:gbpcvhsw'),
 'lAlarm': (156, -3, 'reese', 0, 'fourB:-:~r2:bpasr', 'break:stab:~r2:gbpasw', 'four:push:K:gbpcvhla', 'break2:iron:~r4:gbpsyr', 'drive:push:K:gbpcvhlwsa'),
 'lCold': (94, 2, 'saw', 1, 'tick:-:W:bpka', 'tick:-:~r2:bpar', 'half:-:W:bpvsa', 'war:-:~r2:bpasyhr', 'half:stab:W:gbpcvhs'),
 'lFreeze': (142, 2, 'oct', 2, 'fourB:-:~r2:bpasr', 'four:stab:v2:gbpvhsa', 'break:stab:~r4:gbpaswyr', 'four:push:N:gbpcvhla', 'four:push:N:gbpcvhlwsa'),
 'lBoot': (138, 0, 'oct', 3, 'war:-:~r1:bpasyr', 'four:-:v1:bpvkas', 'half:stab:~r1:gbpchwyr', 'four:push:C:gbpcvhlwa', 'four:push:C:gbpcvhlwsa:3'),
 'lCustoms': (118, -2, 'reese', 1, 'tick:-:v1:bpka', 'tick:-:~r2:bpar', 'half:stab:~r1:gbpsah', 'break2:stab:~r4:gbpaswyr', 'half:push:M:gbpcvhsa'),
 'lOrders': (126, 0, 'oct', 0, 'pulse:-:v3:bpka', 'fourB:-:~v3:bpasr', 'four:push:T:gbpcvhla', 'half:stab:~r3:gbpsywr', 'four:push:T:gbpcvhlwsa'),
}
# 標題曲：不分層，整首混成一條
TITLE = {
 'title': (92, 0, 'saw', 1, 'none:-:v3:bpka', 'pulse:-:C:bpkavr', 'half:long:C:gbpcvhlw', 'half:-:v3:bpkvahr', 'half:push:C:gbpcvhlwsa:2'),
 'zTheme': (88, 0, 'saw', 2, 'none:-:C:bpka', 'pulse:-:v1:bpkar', 'half:long:C:gbpcvhs', 'half:long:O:gbpcvhlws'),
 'lTheme': (96, -2, 'saw', 3, 'none:-:W:bpka', 'pulse:-:v4:bpkhar', 'half:long:G:gbpcvhlw', 'half:push:C:gbpcvhlwsa:2'),
}
# 結算短曲：只播一次
STING = {
 'clear': (176, 0, 'saw', 1, 'half:long:e1:gbpcvhlw'), 'allclear': (168, 0, 'saw', 1, 'half:long:e2:gbpcvhla', 'half:long:e1:gbpcvhlw'), 'fail': (100, 0, 'saw', 1, 'none:-:e3:bpkv'),
}
DEG = (0, 2, 3, 5, 7, 8, 10); DUR = dict(s=.25, e=.5, d=.75, q=1, t=1.5, h=2, p=3, w=4)
def tune(k):
    out = []
    for i, bar in enumerate(TUNES[k][1].split('|')):
        b = 0
        for x in bar.split():
            a = x[:-1]; n = int(a.rstrip('#b')) - 1; m = 62 + 12 * (n // 7) + DEG[n % 7] + a.count('#') - a.count('b'); out.append([m, DUR[x[-1]]]); b += DUR[x[-1]]
        assert b == 4 or not TUNES[k][1], (k, i + 1, b)
    return out
def cues():
    C = {}
    for n, (bpm, tr, bass, arp, *form) in (SONGS | TITLE | STING).items():
        F = []
        for f in form:
            kit, riff, t, fl, *up = f.split(':'); only = t[0] == '~'; t = t.lstrip('~'); F.append((kit, None if riff == '-' else riff, TUNES[t][0], None if only else tune(t), fl, int(up[0]) if up else 0))
        C[n] = dict(bpm=bpm, tr=tr, bass=bass, arp=arp, form=F, one=n in TITLE or n in STING, once=n in STING)
    return C
if __name__ == '__main__':
    # 檢查：每小節拍數、重拍長音是不是和弦音
    import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from compose import chord
    for k, (H, _) in TUNES.items():
        b = 0; H = [chord(h) for h in H.split()]; assert len(H) == 8
        for m, d in tune(k):
            r, q = H[int(b // 4)]
            if d >= 1.5 and (m - r) % 12 not in q: print(k, '小節', int(b // 4) + 1, '拍', b % 4 + 1, '音', m, '不在和弦')
            b += d
