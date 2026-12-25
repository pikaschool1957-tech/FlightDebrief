import { Server } from 'lucide-react';

interface ServerModePanelProps {
  onReturnToCsv: () => void;
}

export function ServerModePanel({ onReturnToCsv }: ServerModePanelProps) {
  return (
    <div className="flex-1 bg-[#070b11] flex items-center justify-center p-6 overflow-y-auto">
      <div className="w-full max-w-xl bg-[#0b111b] border border-slate-800 rounded-lg p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-slate-800 flex items-center justify-center shrink-0">
              <Server className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100">Server Stream Mode</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Planned for Phase 2 · Shared 6DOF telemetry adapter is already in place
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800 opacity-75">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Endpoint URL</label>
            <input
              disabled
              type="text"
              value="wss://telemetry.example.com/v1/6dof"
              className="w-full h-9 px-3 text-xs font-mono-tabular bg-[#0f1622] border border-slate-800 rounded text-slate-400"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Protocol</label>
            <select
              disabled
              value="ws"
              className="w-full h-9 px-3 text-xs bg-[#0f1622] border border-slate-800 rounded text-slate-400"
            >
              <option value="ws">WebSocket</option>
              <option value="sse">Server-Sent Events (SSE)</option>
              <option value="poll">HTTP Polling</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Pause Behavior</label>
            <select
              disabled
              value="latest"
              className="w-full h-9 px-3 text-xs bg-[#0f1622] border border-slate-800 rounded text-slate-400"
            >
              <option value="latest">Buffer updates, jump to live on continue</option>
              <option value="drain">Buffer updates, drain queue on continue</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Stale Timeout</label>
            <input
              disabled
              type="text"
              value="5.0 s"
              className="w-full h-9 px-3 text-xs font-mono-tabular bg-[#0f1622] border border-slate-800 rounded text-slate-400"
            />
          </div>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed pt-2 border-t border-slate-800">
          When you are ready to connect a live server, incoming packets with{' '}
          <span className="font-mono-tabular text-slate-200">timestamp, object_id, lat, lon, height, roll, pitch, yaw</span>{' '}
          will feed directly into the same OpenStreetMap markers, pilot instrumentation panel, profile chart, and unit engine.
        </p>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onReturnToCsv}
            className="px-4 py-2 text-xs font-semibold bg-cyan-500 text-slate-950 rounded-md hover:bg-cyan-400 transition-colors cursor-pointer"
          >
            Back to CSV Replay
          </button>
        </div>
      </div>
    </div>
  );
}
