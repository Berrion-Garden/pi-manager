# frozen_string_literal: true

module ExtensionsHelper
  def extension_type_badge_class(type, size: :sm)
    size_classes = case size
                   when :lg then "px-3 py-1 rounded-lg text-sm"
                   else "px-2 py-0.5 rounded text-xs"
                   end
    base = "inline-flex items-center #{size_classes} font-medium border"
    if type == "npm"
      "#{base} bg-blue-900/40 text-blue-300 border-blue-800/50"
    else
      "#{base} bg-amber-900/40 text-amber-300 border-amber-800/50"
    end
  end
end
