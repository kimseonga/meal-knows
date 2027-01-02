"""급식 메뉴 이름을 그림과 통계에 쓸 종류로 나눈다. 앱에 나오는 음식은 dishes.json에 하나씩 짝지어 두었고, 그 표가 먼저다.
아래 규칙은 표에 없는 음식의 통계와, 새 음식의 그림을 짐작할 때만 쓴다(confirm_dishes.py). 위에 있는 규칙이 먼저다."""
import json, re
from pathlib import Path

KINDS = [(kind, label, re.compile(pattern)) for kind, label, pattern in [
    ("icecream", "아이스크림", r"(아이스크림|샤베트|셔벗|아이스바)$"),
    ("drink", "주스와 음료", r".(주스|쥬스|에이드|스무디)$"),
    ("yogurt", "요구르트", r"(요구르트|요거트|야쿠르트)$"),
    ("pudding", "푸딩", r"푸딩$"),
    ("jelly", "젤리와 푸딩", r"(젤리|푸딩)$"),
    ("eggtart", "에그타르트", r"타르트$"),
    ("yakgwa", "약과", r"약과$"),
    ("fishbread", "붕어빵", r"붕어빵$"),
    ("donut", "츄러스와 도넛", r"(츄러스|츄로스|도넛|도너츠|도나쓰)$"),
    ("tteokbokki", "떡볶이", r"떡볶이(별튀김|김말이)?$"),
    ("chicken", "치킨과 닭강정", r"(치킨|치킨강정|너겟|텐더|지파이)$|닭[가-힣]*(튀김|강정)$|닭봉[가-힣]*조림$"),
    ("hotdog", "핫도그", r"핫도그$"),
    ("sotteok", "소떡소떡", r"(소떡소떡|소떡|소떡갈떡|떡꼬치|^떡강정)$"),
    ("cake", "케이크", r"(케이크|케익|머핀|브라우니)$"),
    ("cookie", "쿠키", r"쿠키$"),
    ("pie", "파이", r"(블루베리|크라운|사과|애플)파이$"),
    ("bread", "빵과 과자", r"(빵|케이크|케익|머핀|파이|쿠키|와플|카스테라|마들렌|휘낭시에|브라우니)$"),
    ("ricecake", "떡", r"(?<!장)(떡|경단)$"),
    ("dumpling", "만두", r"(만두(강정)?|교자|딤섬)$"),
    ("curry", "카레", r"(카레|카레라이스|카레밥|하이라이스)$"),
    ("jjajangmyeon", "짜장면", r"(짜장면|자장면)$"),
    ("jjajang", "짜장", r"(짜장밥|자장밥|짜장|자장)$"),
    ("creampasta", "크림 파스타", r"(크림|투움바|까르보나라|카르보나라|로제)(스파게티|파스타)$"),
    ("spaghetti", "스파게티", r"(스파게티|파스타|떡볶이스파게티)$"),
    ("mixnoodle", "비벼 먹는 국수", r"(막국수|비빔국수|볶음우동|쫄면|비빔면)$"),
    ("noodle", "국수", r"(국수|우동|라면|칼국수|쌀국수|짬뽕|메밀면)$"),
    ("japchae", "잡채", r"잡채$"),
    ("bibimbap", "비빔밥", r"비빔밥$"),
    ("ricebowl", "덮밥", r"덮밥$"),
    ("omurice", "오므라이스", r"오므라이스$"),
    ("gimbap", "김밥과 주먹밥", r"(김밥|주먹밥|유부초밥)$"),
    ("mixrice", "볶음밥", r"(볶음밥|리조또|필라프)$"),
    ("whitebroth", "곰탕과 설렁탕", r"국밥$"),
    ("whiterice", "흰쌀밥", r"^(친환경|칼슘|칼슘강화|무농약|유기농)*(쌀밥|흰밥|흰쌀밥|백미밥|찹쌀밥|즉석밥|오뚜기밥)$"),
    ("rice", "밥", r"(?<!치)밥$"),
    ("seaweedsoup", "미역국", r"미역국$"),
    ("sweetpotato", "고구마", r"고구마(맛탕|구이|빠스)?$|채소맛탕$"),
    ("dakgalbi", "닭갈비와 닭볶음탕", r"(닭갈비|닭볶음탕|닭도리탕|닭볶음)$"),
    ("nurungjisoup", "누룽지탕", r"누룽지탕$"),
    ("mooksoup", "묵국", r"(도토리|청포)묵채?국$"),
    ("sundae", "순대볶음", r"순대[가-힣]*볶음$"),
    ("potatopancake", "감자전", r"감자전$"),
    ("noodlesoup", "국수가 든 국", r"(우동장국|우동국|국수장국|소면국)$"),
    ("maratang", "마라탕", r"마라탕$"),
    ("clearsoup", "맑은 국과 탕", r"(하얀짬뽕|나가사키짬뽕|맑은순두부|황태해장)국$"),
    ("mook", "묵무침", r"묵[가-힣]*무침$"),
    ("bellflower", "도라지무침", r"도라지(무침|초무침|나물)$"),
    ("radishgreens", "무나물", r"^무(나물|나물볶음)?$"),
    ("broccoli", "브로콜리", r"^(오징어)?브로콜리(숙회|초회|무침|나물)?$"),
    ("cucumber", "오이무침", r"(소고기|쇠고기)오이볶음$"),
    ("eggplant", "가지나물", r"^가지$"),
    ("lotusroot", "연근조림", r"^(?!.*감자)[가-힣]*연근[가-힣]*조림$"),
    ("tofu", "두부 반찬", r"두부[가-힣]*김치$|두부튀김[가-힣]*조림$"),
    ("redsoup", "얼큰한 국과 찌개", r"김치.*국$|감자탕$|추어탕$|(햄|햄모듬|어묵매운|명란)찌개$|불낙전골$"),
    ("sproutsoup", "콩나물국", r"콩나물국$"),
    ("ricecakesoup", "떡국과 만둣국", r"(떡|만두|만둣)국$"),
    ("eggsoup", "달걀국", r"(달걀|계란)(파|실파|대파|부추|맑은)?(국|탕)$"),
    ("fishcakesoup", "어묵국", r"어묵(무|매운|다시마|가쓰오장)?(국|탕)$"),
    ("seafoodsoup", "꽃게탕과 매운탕", r"(꽃게탕|해물탕|동태찌개|동태탕|동태국|알탕|매운탕)$"),
    ("whitebroth", "곰탕과 설렁탕", r"(곰탕|설렁탕|순대국|순댓국|사골국|삼계탕|백숙)$"),
    ("miso", "된장국", r"(된장국|된장찌개|시래기국|시래깃국|아욱국|근대국|배추국|배춧국|시금치국|냉이국|토장국|시락국|청국장찌개)$"),
    ("redsoup", "얼큰한 국과 찌개", r"(김치찌개|김칫국|김치국|육개장|닭개장|순두부찌개|순두부국|부대찌개|해장국|고추장찌개|짬뽕국)$"),
    ("cream", "수프", r"(스프|수프)$"),
    ("clearsoup", "맑은 국과 탕", r"(국|(?<!그라)탕|찌개|전골)$"),
    ("kkakdugi", "깍두기와 총각김치", r"(?<!오이)깍두기(김치)?$|(총각김치|알타리김치|석박지|섞박지)$"),
    ("whitekimchi", "백김치와 동치미", r"(백김치|동치미|나박김치)$"),
    ("pickle", "피클과 단무지", r"(피클|단무지|단무지무침|장아찌|치킨무)$"),
    ("cucumberkimchi", "오이김치", r"오이(김치|소박이|깍두기|소박이김치)$"),
    ("greenkimchi", "열무김치와 푸른 채소 겉절이", r"(열무|파|갓|깻잎|부추|얼갈이|얼갈이무|청경채|청경채사과|고들빼기|상추|치커리|참나물|겨울초)(김치|겉절이)$"),
    ("radishsalad", "무생채", r"(무말랭이김치|무생채무침)$"),
    ("kimchi", "김치", r"(김치|배추겉절이|겉절이)$"),
    ("fruitsalad", "과일샐러드", r"(과일|과일요거트|망고|만다린|황도|사과)샐러드$"),
    ("salad", "샐러드", r"샐러드$"),
    ("quailegg", "메추리알과 달걀 조림", r"(메추리알|계란|달걀)[가-힣]*(장조림|조림)$"),
    ("steamedegg", "달걀찜과 스크램블", r"((계란|달걀)찜|스크램블|스크램블에그)$"),
    ("friedegg", "달걀프라이", r"(계란|달걀)(후라이|프라이)$"),
    ("egg", "달걀말이와 달걀 부침", r"((계란|달걀)(말이|부침|전)|오믈렛)$"),
    ("tofu", "두부 반찬", r"두부(구이|조림|부침|강정|양념조림)?$"),
    ("fishcake", "어묵 반찬", r"어묵(볶음|조림|채소볶음|야채볶음|매콤볶음)?$"),
    ("sausage", "소시지와 햄", r"(소시지|비엔나|소세지|햄)(볶음|구이|야채볶음|채소볶음|케찹볶음|케첩볶음)?$"),
    ("patty", "떡갈비와 함박스테이크", r"(떡갈비|함박|함박스테이크|햄버그스테이크|동그랑땡|완자전)(구이|조림)?$"),
    ("zucchini", "호박나물", r"호박건새우볶음$"),
    ("anchovy", "멸치와 진미채", r"(멸치|잔멸치|건새우|아몬드멸치|멸치견과류|견과류멸치)(볶음|조림|무침)$"),
    ("friedshrimp", "새우튀김", r"새우(튀김|까스|가스|강정)$"),
    ("friedveg", "채소튀김", r"(김말이|김말이튀김|야채튀김|채소튀김|연근튀김|고구마튀김|단호박튀김|깻잎튀김|고추튀김)$|(우엉|김말이)[가-힣]*(튀김|강정)$"),
    ("tangsuyuk", "탕수육과 강정", r"(탕수육|꿔바로우)$|(코다리|코다리살|장어|도라지|떡)강정$"),
    ("seafood", "오징어와 낙지 반찬", r"(오징어|낙지|쭈꾸미|주꾸미|새우)(볶음|무침|초무침|채소볶음|야채볶음)$|진미채(볶음|무침)$"),
    ("fish", "생선", r"(고등어|삼치|갈치|임연수|가자미|조기|코다리|연어|꽁치|동태|명태|생선|대구|가재미)(구이|조림|데리야끼구이|카레구이)$"),
    ("potato", "감자", r"감자튀김$"),
    ("cutlet", "돈가스와 튀김", r"(돈가스|돈까스|까스|가스|커틀릿|커틀렛|튀김|강정)$"),
    ("ribs", "갈비찜", r"갈비(찜|엿장조림)$"),
    ("jjimdak", "찜닭", r"(찜닭|닭찜|닭조림)$|닭고기[가-힣]*조림$"),
    ("spicypork", "제육볶음", r"(제육볶음|돼지고기볶음|돈육볶음|두루치기|주물럭|고추장불고기|오삼불고기|제육불고기)$"),
    ("suyuk", "수육과 보쌈", r"(수육|보쌈)$"),
    ("potato", "감자", r"감자(엿장|고추장|햄장)조림$"),
    ("fishcake", "어묵 반찬", r"어묵채?엿장조림$"),
    ("fish", "생선", r"삼치엿장조림$|(고등어|삼치|갈치|가자미|동태|코다리|꽁치)감자조림$"),
    ("rootgreens", "우엉, 연근, 고사리 반찬", r"^(?!.*감자)[가-힣]*(우엉|연근)[가-힣]*조림$"),
    ("meat", "불고기와 고기 반찬", r"(불고기|장조림|오리구이|훈제오리|훈제오리구이)$"),
    ("gim", "김", r"(김구이|김자반|조미김|구운김|맛김|도시락김|김무침)$"),
    ("potatostir", "감자채볶음", r"감자채볶음$"),
    ("potato", "감자", r"감자(조림|볶음|맛탕|구이|튀김|샐러드|버터구이|전)?$|맛탕$"),
    ("mungsprout", "숙주나물", r"숙주(나물|무침|나물무침)?$"),
    ("sprout", "콩나물과 숙주나물", r"(콩나물|숙주)(나물|무침|나물무침)?$"),
    ("radishsalad", "무생채", r"무생채$"),
    ("zucchini", "호박나물", r"호박(나물|볶음|나물볶음|무침)$"),
    ("rootgreens", "우엉, 연근, 고사리 반찬", r"고사리(나물|볶음|나물볶음)?$"),
    ("eggplant", "가지나물", r"가지(나물|무침|볶음|나물무침|나물볶음)$"),
    ("mushroom", "버섯 반찬", r"버섯(나물|무침|볶음|나물볶음|조림|구이)?$"),
    ("cucumber", "오이무침", r"오이(무침|생채|초무침|고추장무침|초회)?$"),
    ("greens", "나물", r"(시금치|취나물|미나리|부추|참나물|청경채|비름|고사리|얼갈이|근대|유채|브로콜리|열무|봄동|깻잎|상추|오이|도라지|무생채|무|가지|애호박|(?<!단)호박|버섯)(나물|무침|나물무침|볶음|나물볶음|초무침|생채|고추장무침|된장무침|겉절이|초회)?$"),
    ("tangerine", "귤과 오렌지", r"^(귤|감귤|밀감|오렌지|한라봉|천혜향|조생귤|황금향)$"),
    ("apple", "사과", r"^(사과|꿀사과)$"),
    ("pear", "배", r"^배$"),
    ("persimmon", "단감", r"^(단감|연시)$"),
    ("purplegrape", "포도", r"^포도$"),
    ("grape", "청포도", r"^(샤인머스켓|샤인머스캣|청포도)$"),
    ("melon", "멜론", r"^(메론|멜론)$"),
    ("kiwi", "키위", r"^(키위|골드키위|그린키위)$"),
    ("berry", "딸기", r"^딸기$"),
    ("tomato", "방울토마토", r"^(방울토마토|토마토|대추방울토마토)$"),
    ("banana", "바나나", r"^바나나$"),
    ("pineapple", "파인애플", r"^파인애플$"),
]]
LABEL = {kind: label for kind, label, _ in KINDS}
FRUIT = {"tangerine", "apple", "pear", "persimmon", "grape", "melon", "kiwi", "berry", "tomato", "banana", "pineapple", "purplegrape"}
RICE = {"rice", "whiterice"}
BOWL = {"curry", "jjajang", "jjajangmyeon", "spaghetti", "creampasta", "noodle", "mixnoodle", "mixrice", "bibimbap", "ricebowl", "omurice", "gimbap"}
SOUP = {"noodlesoup", "nurungjisoup", "mooksoup", "seaweedsoup", "miso", "redsoup", "cream", "clearsoup", "sproutsoup", "ricecakesoup", "eggsoup", "fishcakesoup", "seafoodsoup", "whitebroth", "maratang"}
# 급식판에서 맡는 자리. 뺀 음식 자리에는 같은 자리의 음식을 먼저 권한다
ROLES = {"rice": RICE | BOWL, "soup": SOUP, "kimchi": {"kimchi", "kkakdugi", "whitekimchi", "greenkimchi", "cucumberkimchi", "pickle", "radishsalad"}, "fruit": FRUIT,
         "snack": {"cookie", "pie", "pudding", "icecream", "drink", "yogurt", "jelly", "eggtart", "yakgwa", "fishbread", "donut", "hotdog", "sotteok", "cake", "bread", "ricecake", "sweetpotato", "fruitsalad", "tteokbokki"},
         "main": {"chicken", "dumpling", "dakgalbi", "patty", "friedshrimp", "tangsuyuk", "seafood", "fish", "cutlet", "ribs", "jjimdak", "spicypork", "suyuk", "meat"}}
ROLE = {kind: next((r for r, ks in ROLES.items() if kind in ks), "side") for kind in LABEL}
# 그림이 없는 음식의 종류: 급식판에는 이름만 크게 나온다. 그림을 새로 그리지 않고도 새 음식을 넣을 수 있다
NAME_ONLY = {f"name_{role}": role for role in [*ROLES, "side"]}
ROLE.update(NAME_ONLY)


TABLE = json.loads((Path(__file__).parent / "dishes.json").read_text(encoding="utf8"))
DISHES, SKIP = {n: r for n, r in TABLE.items() if r}, {n for n, r in TABLE.items() if not r}   # null은 양념장처럼 음식으로 권하지 않을 이름


def guess(name):
    """이름에 맞는 그림 종류. 맞는 그림이 없으면 None."""
    return next((k for k, _, p in KINDS if p.search(name)), None)


def name_only(name):
    """그림이 없는 음식이 급식판에서 맡을 자리를 짐작한다."""
    return "name_soup" if re.search("(국|탕|찌개|전골)$", name) else "name_rice" if re.search("(밥|면|죽|라멘|우동)$", name) else "name_main" if re.search("(찜|스테이크|불고기|구이|꼬치)$", name) else "name_side"


def kind_of(name):
    return DISHES[name]["kind"] if name in DISHES else guess(name)
