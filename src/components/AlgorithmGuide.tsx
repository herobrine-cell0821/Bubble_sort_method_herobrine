import React from 'react';

export const AlgorithmGuide: React.FC = () => {
  return (
    <div className="flex flex-col gap-12 pt-8 border-t border-slate-200">
      {/* Section: How Bubble Sort Works */}
      <section id="how-it-works" className="flex flex-col gap-6 scroll-mt-20">
        <div className="flex flex-col gap-1.5 max-w-2xl">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            How the Bubble Sort Method Works
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Bubble Sort is a comparison-based sorting algorithm that repeatedly steps through adjacent pairs and swaps elements that are out of order until no swaps remain.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col gap-2">
            <span className="font-mono text-xs font-semibold text-sky-700">
              01. Compare Adjacent Pairs
            </span>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Check Order Left to Right
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Starting at index 0, examine each neighboring pair <code className="font-mono text-slate-800">arr[j]</code> and <code className="font-mono text-slate-800">arr[j + 1]</code>.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col gap-2">
            <span className="font-mono text-xs font-semibold text-sky-700">
              02. Bubble Larger Values
            </span>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Swap When Out of Order
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Whenever <code className="font-mono text-slate-800">arr[j] &gt; arr[j + 1]</code>, swap them. After pass <code className="font-mono text-slate-800">i</code>, the <code className="font-mono text-slate-800">i</code>-th largest element settles into its final slot.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col gap-2">
            <span className="font-mono text-xs font-semibold text-sky-700">
              03. Early-Exit Check
            </span>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Stop on a Clean Pass
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              If an entire pass completes with zero swaps, every pair is already sorted and the algorithm terminates early in <code className="font-mono text-slate-800">O(n)</code> time.
            </p>
          </div>
        </div>
      </section>

      {/* Section: Complexity Breakdown */}
      <section id="complexity" className="flex flex-col gap-5 scroll-mt-20">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Time and Space Complexity
          </h2>
          <p className="text-sm text-slate-600">
            Performance characteristics across input distributions for an array of length n.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3.5 px-5">Case / Metric</th>
                <th className="py-3.5 px-5">Complexity</th>
                <th className="py-3.5 px-5">When It Occurs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-3.5 px-5 font-medium text-slate-900">Best-Case Time</td>
                <td className="py-3.5 px-5 font-mono tabular-nums text-emerald-700 font-medium">
                  O(n)
                </td>
                <td className="py-3.5 px-5 text-slate-600">
                  Input is already sorted and early-exit optimization is enabled (1 pass, 0 swaps).
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-slate-900">Average-Case Time</td>
                <td className="py-3.5 px-5 font-mono tabular-nums text-amber-700 font-medium">
                  O(n²)
                </td>
                <td className="py-3.5 px-5 text-slate-600">
                  Randomly ordered elements requiring roughly n(n − 1) / 4 swaps.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-slate-900">Worst-Case Time</td>
                <td className="py-3.5 px-5 font-mono tabular-nums text-red-700 font-medium">
                  O(n²)
                </td>
                <td className="py-3.5 px-5 text-slate-600">
                  Reverse-sorted input where every comparison triggers a swap.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-slate-900">Auxiliary Space</td>
                <td className="py-3.5 px-5 font-mono tabular-nums text-sky-700 font-medium">
                  O(1)
                </td>
                <td className="py-3.5 px-5 text-slate-600">
                  In-place sorting using only a single temporary variable for swaps.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium text-slate-900">Stability</td>
                <td className="py-3.5 px-5 font-mono text-slate-900 font-medium">
                  Stable
                </td>
                <td className="py-3.5 px-5 text-slate-600">
                  Equal elements preserve their original relative order because swaps only trigger on strict &gt;.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
