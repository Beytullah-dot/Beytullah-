// Offline independent fixed-axis check for the 930124 front group.
// Input: n W H kerf, then n lines containing distinct indexed leaves' w h
// in optimistic hundredths of a millimetre. No compressed multiplicities.
// Checks the relaxed (not necessarily constructible) guillotine envelopes.
#include <algorithm>
#include <cassert>
#include <iostream>
#include <limits>
#include <utility>
#include <vector>
int main() {
  int n, W, H, k;
  if (!(std::cin >> n >> W >> H >> k) || n < 1 || n > 16 ||
      W < 1 || H < 1 || k < 0) return 2;
  using XY = std::pair<int,int>;
  std::vector<XY> p(n);
  for (auto& [w,h] : p)
    if (!(std::cin >> w >> h) || w < 1 || h < 1) return 2;
  const unsigned last = (1u<<n)-1;
  std::vector<std::vector<XY>> envelope(last+1);
  std::vector<long long> areas(last+1);
  unsigned nonempty=0;
  for (unsigned m=1; m<=last; ++m) {
    const unsigned anchor = m & (~m + 1);
    const auto [w,h] = p[__builtin_ctz(anchor)];
    areas[m] = areas[m^anchor] + 1LL*w*h;
    if (areas[m]>1LL*W*H) continue;
    if (m==anchor) {
      if (w<=W && h<=H) envelope[m].emplace_back(w,h);
    } else {
      std::vector<XY> all;
      auto add = [&](int a,int b) { if(a<=W && b<=H) all.emplace_back(a,b); };
      // Anchor follows the left child; all unordered partitions included.
      for (unsigned a=(m-1)&m; a; a=(a-1)&m) if(a&anchor) {
        for (auto [x,y] : envelope[a]) for (auto [u,v] : envelope[m^a]) {
          add(x+u+k,std::max(y,v));
          add(std::max(x,u),y+v+k);
        }
      }
      std::sort(all.begin(),all.end());
      int yMin = std::numeric_limits<int>::max();
      for (const auto& xy : all) if (xy.second < yMin) {
        envelope[m].push_back(xy);
        yMin = xy.second;
      }
    }
    if (!envelope[m].empty()) ++nonempty;
  }
  std::cout << "examined " << last << " masks; "
            << nonempty << " nonempty frontiers; full mask: "
            << (envelope[last].empty()?"IMPOSSIBLE":"MAY-FIT") << '\n';
  return envelope[last].empty()?0:1;
}
