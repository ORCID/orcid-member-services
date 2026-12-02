package org.orcid.mp.user.data.migration;

import com.mongodb.client.MongoCollection;
import com.mongodb.client.MongoDatabase;
import com.mongodb.client.model.IndexOptions;
import com.mongodb.client.model.Indexes;
import io.mongock.api.annotations.ChangeUnit;
import io.mongock.api.annotations.Execution;
import io.mongock.api.annotations.RollbackExecution;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@ChangeUnit(id = "make-email-index-unique", order = "004", author = "George Nash")
public class MakeEmailIndexUnique {

    private static final Logger LOG = LoggerFactory.getLogger(MakeEmailIndexUnique.class);
    private static final String COLLECTION_NAME = "jhi_user";
    private static final String INDEX_NAME = "email";

    @Execution
    public void execution(MongoDatabase mongoDatabase) {
        MongoCollection<Document> userCollection = mongoDatabase.getCollection(COLLECTION_NAME);

        for (Document index : userCollection.listIndexes()) {
            if (INDEX_NAME.equals(index.getString("name"))) {
                LOG.info("Dropping existing non-unique index '{}'", INDEX_NAME);
                userCollection.dropIndex(INDEX_NAME);
                break;
            }
        }

        userCollection.createIndex(
                Indexes.ascending("email"),
                new IndexOptions().name(INDEX_NAME).unique(true)
        );
        LOG.info("Successfully created unique index '{}' on collection '{}'", INDEX_NAME, COLLECTION_NAME);
    }

    @RollbackExecution
    public void rollbackExecution(MongoDatabase mongoDatabase) {
        MongoCollection<Document> userCollection = mongoDatabase.getCollection(COLLECTION_NAME);

        for (Document index : userCollection.listIndexes()) {
            if (INDEX_NAME.equals(index.getString("name"))) {
                userCollection.dropIndex(INDEX_NAME);
                break;
            }
        }

        userCollection.createIndex(
                Indexes.ascending("email"),
                new IndexOptions().name(INDEX_NAME)
        );
        LOG.info("Rolled back '{}' index to non-unique on collection '{}'", INDEX_NAME, COLLECTION_NAME);
    }
}