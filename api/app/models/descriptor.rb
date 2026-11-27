class Descriptor < ApplicationRecord
  belongs_to :household

  before_validation :normalize_word

  validates :word, presence: true,
                   format: { with: /\A[a-z0-9-]+\z/, message: "must be a single word" },
                   uniqueness: { scope: :household_id, case_sensitive: false, message: "already exists" }

  def self.human_attribute_name(attr, options = {})
    attr.to_s == "word" ? "Descriptor" : super
  end

  private

  def normalize_word
    self.word = word.to_s.strip.downcase
  end
end
