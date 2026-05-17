## 2024-05-18 - Promise.all Parallelization
**Learning:** Sequential await loops on large external fetches (like `fetchFolderContents` in proxy routes) cause severe N+1 API request issues, scaling latency linearly with the number of folders.
**Action:** Always refactor sequential loop API calls into concurrent `Promise.all` + `.map` execution blocks for drastically reduced total fetch times.
