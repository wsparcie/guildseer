export function StatCard({
  title,
  value,
}: {
  title: string
  value: string | number
}) {
  return (
    <div className="bg-white rounded-lg shadow p-4 border">
      <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}
