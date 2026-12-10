# HappyWan source notes

Pack: `scripts/short-video/content/happywan/`
Research date: 2026-12-09
Event date: 2026-12-08

## Core claims

| Claim                                                                                                                                                                                  | Source                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| HappyWan launched on 2026-12-08                                                                                                                                                        | https://www.happywan.cn/ ; QbitAI, 2026-12-08          |
| Single generation up to 45 seconds                                                                                                                                                     | https://www.happywan.cn/ ; QbitAI, 2026-12-08          |
| Up to 70 references: 50 images, 10 video, 10 audio                                                                                                                                     | https://www.happywan.cn/ ; QbitAI, 2026-12-08          |
| Built by Alibaba Token Hub (ATH) multimodal lab, led by Zheng Bo; combines Wan and HappyHorse teams                                                                                    | QbitAI, 2026-12-08                                     |
| API list price 0.3 / 0.6 / 1.2 yuan per second at 480p / 720p / 1080p; 45s 480p about 13.5 yuan                                                                                        | 36Kr, 2026-12-08                                       |
| Seedance 2.5 0.67 / 1.51 / 3.74 yuan per second; Kling 3.0 0.9 / 1.2 / 3.0; Veo 3.1 about 2.8 yuan per second, 8s per call                                                             | 36Kr price table, 2026-12-08                           |
| ByteDance's Jianying, CapCut, Dreamina and Jimeng list HappyWan; about one third of Seedance 2.5's price                                                                               | 36Kr, 2026-12-08; IT Home Weibo screenshot, 2026-12-08 |
| Alibaba acknowledges room on spatial consistency and character blocking; third-party tests report drift on complex fights and beyond 30 reference assets; API concurrency 5, queue 500 | 36Kr, 2026-12-08                                       |
| Veo 3.1 can extend to 148s; Kling can extend to 2 minutes, so 45s is not the longest total duration                                                                                    | 36Kr, 2026-12-08                                       |

Source URLs:

- https://www.happywan.cn/
- https://www.qbitai.com/2026/12/515917.html
- https://36kr.com/p/4103348203952009
- https://36kr.com/p/4103395173729797
- https://cj.sina.com.cn/articles/view/1887344341/707e96d504001yrhi

## Visual assets

All demo clips are from the official HappyWan site (https://www.happywan.cn/), downloaded 2026-12-09. They are 10.01s, 1080x1080, 60fps samples, not the full 45s generation. The 169.76s launch film is also official. No standalone 45s demo file was available without WeChat authentication.

- `assets/happywan-truck-candy.mp4` — hook: truck spills candy into a city street, woman answers a phone.
- `assets/happywan-winter.mp4` — winter carousel / ice rink scene.
- `assets/happywan-intimate.mp4` — cat and man by a window, slower emotional beat.
- `assets/happywan-launch-film.mp4` — official launch film, 1920x1080, 25fps.
- `assets/happywan-launch-poster.jpg` — official launch key art, 700x271.
- `assets/happywan-site.png` — official site capture, 1280x900; Chinese UI, not used on screen.
- `assets/happywan-jimeng.jpg` — IT Home Weibo screenshot showing Jimeng's HappyWan integration; Chinese UI, not used on screen.
- `assets/alibaba-hq.jpg` — reused Alibaba Xixi headquarters background.
- `assets/alibaba-logo.png` — reused Alibaba logo.

## Editorial choices

- The video quotes USD approximations for per-second prices because the pipeline is USD-only: 0.3 RMB ≈ $0.04, 0.67 ≈ $0.09, 0.9 ≈ $0.13, 2.8 ≈ $0.39 at roughly 7.1 RMB/USD.
- The 45-second claim is described as one generation, not as the longest total duration. The caveat scene carries the 30+ reference drift and blocking issues.
- ByteDance app names are spoken only; the Chinese UI screenshot is not used on screen to avoid a Chinese-UI gate failure.
