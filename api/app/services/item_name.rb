# Item name normalization shared by the Item model, controllers, the MQTT
# handler, and migrations.
#
# - key:          order-, case-, and whitespace-insensitive match key
#                 ("Spinach, frozen" and "frozen  SPINACH" -> "frozen spinach")
# - tokens:       lowercase search words from a query
# - canonicalize: display form with descriptor words moved after a comma
#                 ("Frozen spinach" -> "Spinach, frozen")
module ItemName
  SEPARATOR = /[\s,]+/

  module_function

  def words(name)
    name.to_s.split(SEPARATOR).reject(&:empty?)
  end

  def key(name)
    words(name).map(&:downcase).uniq.sort.join(" ")
  end

  def tokens(query)
    words(query).map(&:downcase).uniq
  end

  def canonicalize(name, descriptor_words)
    parts = words(name)
    return "" if parts.empty?

    descriptor_set = descriptor_words.map { |w| w.to_s.downcase }.to_set
    descriptors, base = parts.partition { |w| descriptor_set.include?(w.downcase) }

    if descriptors.empty? || base.empty?
      return capitalize_first(parts.join(" "))
    end

    tail = descriptors.map(&:downcase).uniq.sort
    ([capitalize_first(base.join(" "))] + tail).join(", ")
  end

  def capitalize_first(str)
    str.empty? ? str : str[0].upcase + str[1..]
  end
end
