"""First digits of 2^1 .. 2^1000 (the number in the script)."""
from collections import Counter
c = Counter(str(2 ** n)[0] for n in range(1, 1001))
print(sorted(c.items()))  # 1: 301, 2: 176, 3: 125, 4: 97, 5: 79, 6: 69, 7: 56, 8: 52, 9: 45
