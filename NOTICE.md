# Examples and rights

The solver, text and SVG diagram code are distributed under the MIT licence. The diagrams are drawn from the current stacks. No paper illustrations, port records, external fonts or third-party JavaScript are bundled in the website.

* V. Galle, C. Barnhart and P. Jaillet, [A new binary formulation of the restricted container relocation problem based on a binary encoding of configurations](https://web.mit.edu/~jaillet/www/general/ejor-11-17.pdf), manuscript dated November 2017, pages 1–2. The preset **paper** uses the six numeric container locations from Figure 2. Its three relocations are an external check.
* V. Galle, V. H. Manshadi, S. Borjian Boroujeni, C. Barnhart and P. Jaillet, [The Stochastic Container Relocation Problem](https://vgalle.github.io/files/TheStochasticContainerRelocationProblem.pdf), January 2018 manuscript, pages 7–8 and 13–15. [MIT record](https://dspace.mit.edu/entities/publication/5019ebfb-e369-4312-9262-d588388cc58b). The **batches** preset uses the six IDs and locations in Figure 4b and generates all permutations within the three batches. The experiment changes the information model and the objective. Section 2.1.2 discusses priority rules. Our comparison heuristic scores compatible orders directly.
* **demo**, **quartet** and **trap** are synthetic exercises. The twelve-box demo was selected to illustrate multiple changes in the optimal policy. It is outside the measured comparison corpus. Quartet is a subset of seed 88. Neither case measures operations at a terminal.

Test dependencies are installed separately using package-lock.json. Playwright and Playwright Core use Apache-2.0, axe-core uses MPL-2.0 and the optional macOS dependency fsevents uses MIT. Chromium is supplied by the test host. No test dependency ships in the static build.

代码、文本和自绘图示采用 MIT 许可。两组论文案例使用上述图中的数值，第二组改用滚动信息窗口。其余为合成练习。未使用真实码头作业记录，网页也未打包论文插图或第三方运行库。
