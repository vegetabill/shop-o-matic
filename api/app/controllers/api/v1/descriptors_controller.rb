module Api
  module V1
    class DescriptorsController < ApplicationController
      before_action :set_descriptor, only: [:update, :destroy]

      # GET /api/v1/households/:household_id/descriptors
      # An empty list is refilled with the defaults first.
      def index
        current_household.ensure_default_descriptors!
        descriptors = current_household.descriptors.order(:word)
        render json: descriptors.map { |d| descriptor_json(d) }
      end

      # POST /api/v1/households/:household_id/descriptors
      def create
        descriptor = current_household.descriptors.build(descriptor_params)

        if descriptor.save
          render json: descriptor_json(descriptor), status: :created
        else
          render json: { error: "Failed to create descriptor", details: descriptor.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # PUT /api/v1/households/:household_id/descriptors/:id
      def update
        if @descriptor.update(descriptor_params)
          render json: descriptor_json(@descriptor)
        else
          render json: { error: "Failed to update descriptor", details: @descriptor.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # DELETE /api/v1/households/:household_id/descriptors/:id
      # The last descriptor can't be deleted. Locking the household serializes
      # deletes, so two members can't each remove one of the last two words.
      def destroy
        deleted = current_household.with_lock do
          next false if current_household.descriptors.count <= 1

          @descriptor.destroy!
          true
        end

        if deleted
          render json: { message: "Descriptor deleted successfully" }, status: :ok
        else
          render json: { error: "Failed to delete descriptor", details: ["A household must keep at least one descriptor"] }, status: :unprocessable_entity
        end
      end

      private

      def set_descriptor
        @descriptor = current_household.descriptors.find(params[:id])
      rescue ActiveRecord::RecordNotFound
        render json: { error: "Descriptor not found" }, status: :not_found
      end

      def descriptor_params
        params.require(:descriptor).permit(:word)
      end

      def descriptor_json(descriptor)
        {
          id: descriptor.id,
          word: descriptor.word,
          household_id: descriptor.household_id,
          created_at: descriptor.created_at,
          updated_at: descriptor.updated_at
        }
      end
    end
  end
end
